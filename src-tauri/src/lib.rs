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

        let class = env.get_object_class(&context).ok()?;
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

        let class = env.get_object_class(&context).ok()?;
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
            Err(_) => return false,
        };
        let mut env = match vm.attach_current_thread() {
            Ok(e) => e,
            Err(_) => return false,
        };
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };

        let class = match env.get_object_class(&context) {
            Ok(c) => c,
            Err(_) => return false,
        };

        match env.call_static_method(
            class,
            "hasStoragePermission",
            "(Landroid/content/Context;)Z",
            &[JValue::Object(&context)],
        ) {
            Ok(val) => val.z().unwrap_or(false),
            Err(_) => false,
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

        let class = match env.get_object_class(&context) {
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
fn check_file_exists(path: String) -> Result<bool, String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JValue};
        let ctx = ndk_context::android_context();
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }
            .map_err(|error| error.to_string())?;
        let mut env = vm.attach_current_thread().map_err(|error| error.to_string())?;
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };
        let class = env.get_object_class(&context).map_err(|error| error.to_string())?;
        let j_path = env.new_string(&path).map_err(|error| error.to_string())?;
        let result = env.call_static_method(
            class,
            "checkFileExists",
            "(Landroid/content/Context;Ljava/lang/String;)Z",
            &[JValue::Object(&context), JValue::Object(&j_path)],
        );
        match result {
            Ok(value) => value.z().map_err(|error| error.to_string()),
            Err(error) => {
                let _ = env.exception_describe();
                let _ = env.exception_clear();
                Err(format!("Could not check document access: {error}"))
            }
        }
    }
    #[cfg(not(target_os = "android"))]
    {
        std::path::Path::new(&path).try_exists().map_err(|error| error.to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            document_picker::pick_document,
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
mod document_picker;
pub mod pdf_commands;
pub mod screenplay_commands;
