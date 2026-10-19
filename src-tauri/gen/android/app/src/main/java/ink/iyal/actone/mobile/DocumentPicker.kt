package ink.iyal.actone.mobile

import android.app.Activity
import android.content.Intent
import java.util.concurrent.CompletableFuture

/** System documents retain their URI grants across process restarts. */
object DocumentPicker {
  fun pick(activity: MainActivity, name: String, mime: String): String? {
    val result = CompletableFuture<String?>()
    activity.runOnUiThread {
      try {
        val intent = Intent(if (name.isEmpty()) Intent.ACTION_OPEN_DOCUMENT else Intent.ACTION_CREATE_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = mime
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
          if (name.isNotEmpty()) putExtra(Intent.EXTRA_TITLE, name)
        }
        activity.launchActivityForResult(intent) { response ->
          try {
            val data = response?.data
            val uri = data?.data
            val flags = (data?.flags ?: 0) and
              (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            if (response?.resultCode != Activity.RESULT_OK || uri == null) {
              result.complete(null)
            } else {
              activity.contentResolver.takePersistableUriPermission(uri, flags)
              result.complete(uri.toString())
            }
          } catch (error: Exception) {
            result.completeExceptionally(error)
          }
        }
      } catch (error: Exception) {
        result.completeExceptionally(error)
      }
    }
    // Only called from a Rust blocking worker, never from the Android UI thread.
    return result.get()
  }
}
