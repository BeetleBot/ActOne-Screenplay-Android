package ink.iyal.actone.mobile

import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.view.ActionMode
import android.view.Menu
import android.view.MenuItem
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File
import java.lang.ref.WeakReference

class MainActivity : TauriActivity() {
  private var selectionActionMode: ActionMode? = null
  private var appearanceDark = false
  private var appearanceBackground = android.graphics.Color.parseColor("#eeeeee")

  companion object {
    private const val PARKING_ACTION_ID = 0x0a710001
    @Volatile
    private var currentActivity: WeakReference<MainActivity>? = null

    private val incomingDocuments = java.util.concurrent.ConcurrentLinkedQueue<Intent>()

    @JvmStatic
    fun takeOpenDocument(context: Context): String? {
      val request = incomingDocuments.poll() ?: return null
      return try {
        val uri = request.data ?: return null
        val name = getDisplayName(context, uri.toString()) ?: "Screenplay.actone"
        require(name.endsWith(".actone", ignoreCase = true)) { "Choose an .actone screenplay file." }
        var persistentWrite = false
        if (uri.scheme == "content") {
          val grants = request.flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
          if (request.flags and Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION != 0) {
            try {
              context.contentResolver.takePersistableUriPermission(uri, grants)
              persistentWrite = grants and Intent.FLAG_GRANT_WRITE_URI_PERMISSION != 0
            } catch (_: SecurityException) { }
          }
        } else if (uri.scheme == "file") {
          persistentWrite = File(uri.path ?: "").canWrite()
        }
        // A file manager may grant read access only until this activity closes.
        // Keep an editable copy rather than losing access on the next app launch.
        val path = if (persistentWrite) uri.toString() else {
          val folder = File(context.filesDir, "opened-actone/${java.util.UUID.randomUUID()}")
          check(folder.mkdirs()) { "Could not create a screenplay copy." }
          val copy = File(folder, File(name).name)
          try {
            val input = context.contentResolver.openInputStream(uri)
              ?: throw IllegalStateException("Could not read this screenplay.")
            input.use { source -> copy.outputStream().use { source.copyTo(it) } }
          } catch (error: Exception) {
            copy.delete()
            folder.delete()
            throw error
          }
          copy.absolutePath
        }
        org.json.JSONObject().put("path", path).put("name", name)
          .put("copied", !persistentWrite).toString()
      } catch (error: Exception) {
        org.json.JSONObject().put("error", error.message ?: "Could not open this screenplay.").toString()
      }
    }

    @JvmStatic
    fun getCurrentActivity(): MainActivity? = currentActivity?.get()

    @JvmStatic
    fun getMaterialPalette(context: Context): String {
      if (Build.VERSION.SDK_INT < 31) return "null"
      return try {
        fun tone(name: String): String {
          val resource = context.resources.getIdentifier("system_$name", "color", "android")
          val color = context.getColor(resource)
          return String.format(java.util.Locale.ROOT, "#%06x", color and 0x00ffffff)
        }
        fun scheme(dark: Boolean): org.json.JSONObject {
          val colors = if (dark) mapOf(
            "app" to "neutral1_900", "surface" to "neutral1_800", "elevated" to "neutral2_800",
            "text" to "neutral1_50", "muted" to "neutral2_200", "border" to "neutral2_600",
            "strong" to "neutral2_400", "hover" to "neutral2_800", "selection" to "accent1_800",
            "accent" to "accent1_200", "onAccent" to "accent1_900", "highlight" to "accent3_800"
          ) else mapOf(
            "app" to "neutral1_10", "surface" to "neutral1_0", "elevated" to "accent2_50",
            "text" to "neutral1_900", "muted" to "neutral2_700", "border" to "neutral2_200",
            "strong" to "neutral2_500", "hover" to "neutral1_100", "selection" to "accent1_100",
            "accent" to "accent1_600", "onAccent" to "accent1_0", "highlight" to "accent3_100"
          )
          return org.json.JSONObject().apply {
            colors.forEach { (key, value) -> put(key, tone(value)) }
            put("success", if (dark) "#8ee4aa" else "#146b38")
            put("successBg", if (dark) "#193c28" else "#e0f4e6")
          }
        }
        org.json.JSONObject().put("light", scheme(false)).put("dark", scheme(true)).toString()
      } catch (_: Exception) { "null" }
    }

    @JvmStatic
    fun setAppearance(context: Context, dark: Boolean, background: String) {
      val activity = (context as? MainActivity) ?: currentActivity?.get() ?: return
      val color = try { android.graphics.Color.parseColor(background) } catch (_: IllegalArgumentException) { return }
      activity.runOnUiThread {
        activity.appearanceDark = dark
        activity.appearanceBackground = color
        activity.getSharedPreferences("actone_appearance", Context.MODE_PRIVATE).edit()
          .putBoolean("dark", dark).putInt("background", color).apply()
        activity.applySystemAppearance()
      }
    }

    @JvmStatic
    fun pickDocument(context: Context, name: String, mime: String): String? {
      val activity = (context as? MainActivity)
        ?: currentActivity?.get()
        ?: throw IllegalStateException("Document picker requires the current activity")
      return DocumentPicker.pick(activity, name, mime)
    }

    @JvmStatic
    fun getDisplayName(context: Context, uriString: String): String? {
      return try {
        val uri = Uri.parse(uriString)
        if (uri.scheme.equals("content", ignoreCase = true)) {
          context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
              val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
              if (idx >= 0) {
                val name = cursor.getString(idx)
                if (!name.isNullOrBlank()) {
                  return name
                }
              }
            }
          }
        }
        val file = File(uri.path ?: uriString)
        if (file.name.isNotBlank()) file.name else uri.lastPathSegment
      } catch (_: Throwable) {
        null
      }
    }

    @JvmStatic
    fun checkFileExists(context: Context, pathOrUri: String): Boolean {
      return try {
        if (pathOrUri.startsWith("content://", ignoreCase = true)) {
          val uri = Uri.parse(pathOrUri)
          var found = false
          context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
              found = true
            }
          }
          if (found) return true

          context.contentResolver.openInputStream(uri)?.use {
            return true
          } ?: false
        } else {
          val path = if (pathOrUri.startsWith("file://", ignoreCase = true)) {
            Uri.parse(pathOrUri).path ?: ""
          } else {
            pathOrUri
          }
          val file = File(path)
          file.exists() && file.isFile
        }
      } catch (error: Exception) {
        throw IllegalStateException("Could not check document access", error)
      }
    }

    @JvmStatic
    fun resolveRealPath(context: Context, uriString: String): String? {
      try {
        if (!uriString.startsWith("content://", ignoreCase = true)) {
          if (uriString.startsWith("file://", ignoreCase = true)) {
            return Uri.parse(uriString).path
          }
          return uriString
        }

        val uri = Uri.parse(uriString)

        // 1. Check DocumentContract
        if (DocumentsContract.isDocumentUri(context, uri)) {
          val docId = DocumentsContract.getDocumentId(uri)
          val authority = uri.authority

          // ExternalStorageProvider
          if ("com.android.externalstorage.documents".equals(authority, ignoreCase = true)) {
            val split = docId.split(":")
            val type = split[0]
            if ("primary".equals(type, ignoreCase = true)) {
              return "${Environment.getExternalStorageDirectory().absolutePath}/${if (split.size > 1) split[1] else ""}"
            } else {
              val extDirs = ContextCompat.getExternalFilesDirs(context, null)
              for (dir in extDirs) {
                if (dir != null) {
                  val abs = dir.absolutePath
                  val idx = abs.indexOf("/Android/data")
                  if (idx > 0) {
                    val root = abs.substring(0, idx)
                    val cand = "$root/${if (split.size > 1) split[1] else ""}"
                    if (File(cand).exists()) return cand
                  }
                }
              }
            }
          }
          // DownloadsProvider
          else if ("com.android.providers.downloads.documents".equals(authority, ignoreCase = true)) {
            if (docId.startsWith("raw:")) {
              return docId.substring(4)
            }
            val id = if (docId.startsWith("msf:")) docId.substring(4) else docId
            try {
              val contentUri = ContentUris.withAppendedId(
                Uri.parse("content://downloads/public_downloads"),
                id.toLong()
              )
              getDataColumn(context, contentUri, null, null)?.let { return it }
            } catch (_: Throwable) {}

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
              try {
                val mediaUri = ContentUris.withAppendedId(
                  MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                  id.toLong()
                )
                getDataColumn(context, mediaUri, null, null)?.let { return it }
              } catch (_: Throwable) {}
            }

            // Match by display name in public Download directory
            val name = getDisplayName(context, uriString)
            if (!name.isNullOrBlank()) {
              val downloadDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
              val cand = File(downloadDir, name)
              if (cand.exists()) {
                return cand.absolutePath
              }
            }
          }
          // MediaProvider
          else if ("com.android.providers.media.documents".equals(authority, ignoreCase = true)) {
            val split = docId.split(":")
            val type = split[0]
            val contentUri = when (type) {
              "image" -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
              "video" -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
              "audio" -> MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
              else -> MediaStore.Files.getContentUri("external")
            }
            val selection = "_id=?"
            val selectionArgs = arrayOf(if (split.size > 1) split[1] else docId)
            getDataColumn(context, contentUri, selection, selectionArgs)?.let { return it }
          }
        }

        // 2. Direct query for _data column
        getDataColumn(context, uri, null, null)?.let { return it }

        // 3. Match by display name in standard directories
        val name = getDisplayName(context, uriString)
        if (!name.isNullOrBlank()) {
          val dirs = arrayOf(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
            Environment.getExternalStorageDirectory()
          )
          for (dir in dirs) {
            val cand = File(dir, name)
            if (cand.exists()) return cand.absolutePath
          }
        }
      } catch (_: Throwable) {}

      return null
    }

    private fun getDataColumn(context: Context, uri: Uri, selection: String?, selectionArgs: Array<String>?): String? {
      return try {
        val proj = arrayOf(MediaStore.MediaColumns.DATA)
        context.contentResolver.query(uri, proj, selection, selectionArgs, null)?.use { cursor ->
          if (cursor.moveToFirst()) {
            val idx = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.DATA)
            if (idx >= 0) {
              val data = cursor.getString(idx)
              if (!data.isNullOrBlank()) return data
            }
          }
        }
        null
      } catch (_: Throwable) {
        null
      }
    }

    @JvmStatic
    fun hasStoragePermission(context: Context): Boolean {
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        Environment.isExternalStorageManager()
      } else {
        ContextCompat.checkSelfPermission(
          context,
          android.Manifest.permission.WRITE_EXTERNAL_STORAGE
        ) == PackageManager.PERMISSION_GRANTED
      }
    }

    @JvmStatic
    fun requestStoragePermission(context: Context) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          context.startActivity(intent)
        } else {
          if (context is android.app.Activity) {
            context.runOnUiThread {
              context.requestPermissions(arrayOf(android.Manifest.permission.WRITE_EXTERNAL_STORAGE), 1001)
            }
          }
        }
      } catch (_: Throwable) {
        try {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val intent = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).apply {
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
          } else {
            val intent = Intent(Settings.ACTION_SETTINGS).apply {
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
          }
        } catch (_: Throwable) {}
      }
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    currentActivity = WeakReference(this)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.light(
        android.graphics.Color.parseColor("#f4f4f5"),
        android.graphics.Color.parseColor("#f4f4f5")
      ),
      navigationBarStyle = SystemBarStyle.light(
        android.graphics.Color.TRANSPARENT,
        android.graphics.Color.TRANSPARENT
      )
    )
    super.onCreate(savedInstanceState)
    if (savedInstanceState == null) queueOpenDocument(intent)
    val appearance = getSharedPreferences("actone_appearance", Context.MODE_PRIVATE)
    val systemDark = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES
    appearanceDark = appearance.getBoolean("dark", systemDark)
    appearanceBackground = appearance.getInt("background", android.graphics.Color.parseColor(if (systemDark) "#101010" else "#eeeeee"))
    applySystemAppearance()
    // Resize the WebView's actual frame for system bars and the keyboard.
    // CSS and the dock can then use the same bounded viewport.
    val content = findViewById<android.view.View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val occupied = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime() or
          WindowInsetsCompat.Type.displayCutout()
      )
      view.setPadding(occupied.left, occupied.top, occupied.right, occupied.bottom)
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(content)

    onBackPressedDispatcher.addCallback(this, object : androidx.activity.OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val root = findViewById<android.view.ViewGroup>(android.R.id.content)
        val webView = findWebView(root)
        if (webView != null) {
          webView.evaluateJavascript(
            "(function() { try { return typeof window.__handleAndroidBack === 'function' ? window.__handleAndroidBack() : false; } catch (e) { return false; } })()"
          ) { result ->
            val handled = result?.trim()?.equals("true", ignoreCase = true) == true
            if (!handled) {
              isEnabled = false
              onBackPressedDispatcher.onBackPressed()
              isEnabled = true
            }
          }
        } else {
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
          isEnabled = true
        }
      }
    })
  }

  private fun queueOpenDocument(request: Intent?) {
    if (request?.action != Intent.ACTION_VIEW && request?.action != Intent.ACTION_EDIT) return
    if (request?.data?.scheme !in listOf("content", "file")) return
    incomingDocuments.add(Intent(request))
    findWebView(findViewById<android.view.ViewGroup>(android.R.id.content))?.evaluateJavascript(
      "window.dispatchEvent(new Event('actone:open-document'))", null
    )
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    queueOpenDocument(intent)
  }

  override fun onResume() {
    super.onResume()
    currentActivity = WeakReference(this)
  }

  override fun onActionModeStarted(mode: ActionMode) {
    super.onActionModeStarted(mode)
    selectionActionMode = mode
    val webView = findWebView(findViewById<android.view.ViewGroup>(android.R.id.content)) ?: return
    webView.post {
      webView.evaluateJavascript(
        "typeof window.__actoneParkingSelection === 'function' && window.__actoneParkingSelection('available')"
      ) { available ->
        if (selectionActionMode === mode && available == "true" && mode.menu.findItem(PARKING_ACTION_ID) == null) {
          mode.menu.add(Menu.NONE, PARKING_ACTION_ID, 100, "Add to parking").apply {
            setShowAsAction(MenuItem.SHOW_AS_ACTION_IF_ROOM)
            setOnMenuItemClickListener {
              webView.evaluateJavascript(
                "typeof window.__actoneParkingSelection === 'function' && window.__actoneParkingSelection('park')"
              ) { parked ->
                // Finish only after JS has captured and moved the current selection.
                if (parked == "true" && selectionActionMode === mode) mode.finish()
              }
              true
            }
          }
          mode.invalidate()
        }
      }
    }
  }

  override fun onActionModeFinished(mode: ActionMode) {
    if (selectionActionMode === mode) selectionActionMode = null
    super.onActionModeFinished(mode)
  }

  override fun onDestroy() {
    if (currentActivity?.get() === this) {
      currentActivity = null
    }
    super.onDestroy()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      applySystemAppearance()
      findViewById<android.view.ViewGroup>(android.R.id.content)?.let { root ->
        disableWebViewZoom(root)
      }
    }
  }

  private fun disableWebViewZoom(view: android.view.View) {
    if (view is android.webkit.WebView) {
      view.settings.setSupportZoom(false)
      view.settings.builtInZoomControls = false
      view.settings.displayZoomControls = false
    } else if (view is android.view.ViewGroup) {
      for (i in 0 until view.childCount) {
        disableWebViewZoom(view.getChildAt(i))
      }
    }
  }

  private fun applySystemAppearance() {
    window.statusBarColor = appearanceBackground
    window.navigationBarColor = appearanceBackground
    window.decorView.setBackgroundColor(appearanceBackground)
    findViewById<android.view.View>(android.R.id.content)?.setBackgroundColor(appearanceBackground)
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = !appearanceDark
      isAppearanceLightNavigationBars = !appearanceDark
    }
  }

  private fun findWebView(view: android.view.View?): android.webkit.WebView? {
    if (view is android.webkit.WebView) return view
    if (view is android.view.ViewGroup) {
      for (i in 0 until view.childCount) {
        val found = findWebView(view.getChildAt(i))
        if (found != null) return found
      }
    }
    return null
  }
}
