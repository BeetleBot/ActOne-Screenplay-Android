#[tauri::command]
fn resolve_display_name(uri: String) -> Option<String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JString, JValue};
        let ctx = ndk_context::android_context();
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }.ok()?;
        let mut env = vm.attach_current_thread().ok()?;
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };
        let j_uri = env.new_string(&uri).ok()?;

        let class = env.find_class("ink/iyal/actone/mobile/MainActivity").ok()?;
        let val = env.call_static_method(
            class,
            "getDisplayName",
            "(Landroid/content/Context;Ljava/lang/String;)Ljava/lang/String;",
            &[JValue::Object(&context), JValue::Object(&j_uri)],
        ).ok()?;

        let obj = val.l().ok()?;
        if obj.is_null() {
            return None;
        }
        let j_str = JString::from(obj);
        let rust_str: String = env.get_string(&j_str).ok()?.into();
        Some(rust_str)
    }
    #[cfg(not(target_os = "android"))]
    {
        let path = std::path::Path::new(&uri);
        path.file_name().and_then(|n| n.to_str()).map(ToString::to_string)
    }
}

#[tauri::command]
fn resolve_file_path(uri: String) -> Option<String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JString, JValue};
        let ctx = ndk_context::android_context();
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }.ok()?;
        let mut env = vm.attach_current_thread().ok()?;
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };
        let j_uri = env.new_string(&uri).ok()?;

        let class = env.find_class("ink/iyal/actone/mobile/MainActivity").ok()?;
        let val = env.call_static_method(
            class,
            "resolveRealPath",
            "(Landroid/content/Context;Ljava/lang/String;)Ljava/lang/String;",
            &[JValue::Object(&context), JValue::Object(&j_uri)],
        ).ok()?;

        let obj = val.l().ok()?;
        if obj.is_null() {
            return None;
        }
        let j_str = JString::from(obj);
        let rust_str: String = env.get_string(&j_str).ok()?.into();
        Some(rust_str)
    }
    #[cfg(not(target_os = "android"))]
    {
        Some(uri)
    }
}

#[tauri::command]
fn check_storage_permission() -> bool {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JValue};
        let ctx = ndk_context::android_context();
        let vm = match unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) } {
            Ok(v) => v,
            Err(_) => return true,
        };
        let mut env = match vm.attach_current_thread() {
            Ok(e) => e,
            Err(_) => return true,
        };
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };

        let class = match env.find_class("ink/iyal/actone/mobile/MainActivity") {
            Ok(c) => c,
            Err(_) => return true,
        };

        match env.call_static_method(
            class,
            "hasStoragePermission",
            "(Landroid/content/Context;)Z",
            &[JValue::Object(&context)],
        ) {
            Ok(val) => val.z().unwrap_or(true),
            Err(_) => true,
        }
    }
    #[cfg(not(target_os = "android"))]
    {
        true
    }
}

#[tauri::command]
fn request_storage_permission() {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JValue};
        let ctx = ndk_context::android_context();
        let vm = match unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) } {
            Ok(v) => v,
            Err(_) => return,
        };
        let mut env = match vm.attach_current_thread() {
            Ok(e) => e,
            Err(_) => return,
        };
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };

        let class = match env.find_class("ink/iyal/actone/mobile/MainActivity") {
            Ok(c) => c,
            Err(_) => return,
        };

        let _ = env.call_static_method(
            class,
            "requestStoragePermission",
            "(Landroid/content/Context;)V",
            &[JValue::Object(&context)],
        );
    }
}

#[tauri::command]
fn check_file_exists(path: String) -> bool {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JValue};
        let ctx = ndk_context::android_context();
        let vm = match unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) } {
            Ok(v) => v,
            Err(_) => return std::path::Path::new(&path).is_file(),
        };
        let mut env = match vm.attach_current_thread() {
            Ok(e) => e,
            Err(_) => return std::path::Path::new(&path).is_file(),
        };
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };
        let j_path = match env.new_string(&path) {
            Ok(s) => s,
            Err(_) => return std::path::Path::new(&path).is_file(),
        };

        let class = match env.find_class("ink/iyal/actone/mobile/MainActivity") {
            Ok(c) => c,
            Err(_) => return std::path::Path::new(&path).is_file(),
        };

        match env.call_static_method(
            class,
            "checkFileExists",
            "(Landroid/content/Context;Ljava/lang/String;)Z",
            &[JValue::Object(&context), JValue::Object(&j_path)],
        ) {
            Ok(val) => val.z().unwrap_or_else(|_| std::path::Path::new(&path).is_file()),
            Err(_) => std::path::Path::new(&path).is_file(),
        }
    }
    #[cfg(not(target_os = "android"))]
    {
        std::path::Path::new(&path).is_file()
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            resolve_display_name,
            resolve_file_path,
            check_storage_permission,
            request_storage_permission,
            check_file_exists,
            pdf_commands::render_pdf_bytes,
            pdf_commands::list_pdf_fonts,
            screenplay_commands::generate_screenplay_export,
            screenplay_commands::import_pdf_screenplay,
        ])
        .run(tauri::generate_context!())
        .expect("Unable to launch ActOne Mobile");
}
pub mod pdf;
pub mod pdf_commands;
pub mod screenplay_commands;
