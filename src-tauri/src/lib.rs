#[cfg(target_os = "android")]
pub(crate) fn get_app_class<'a>(
    env: &mut jni::JNIEnv<'a>,
    context: &jni::objects::JObject<'a>,
    class_name: &str,
) -> Result<jni::objects::JClass<'a>, String> {
    use jni::objects::JValue;
    // context.getClassLoader()
    let class_loader = env
        .call_method(context, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])
        .map_err(|e| format!("getClassLoader failed: {e}"))?
        .l()
        .map_err(|e| format!("getClassLoader return object invalid: {e}"))?;

    let j_name = env
        .new_string(class_name.replace('/', "."))
        .map_err(|e| format!("new_string failed: {e}"))?;

    // classLoader.loadClass(name)
    let loaded = env
        .call_method(
            &class_loader,
            "loadClass",
            "(Ljava/lang/String;)Ljava/lang/Class;",
            &[JValue::Object(&j_name)],
        )
        .map_err(|e| format!("loadClass failed for {class_name}: {e}"))?
        .l()
        .map_err(|e| format!("loadClass return invalid: {e}"))?;

    Ok(jni::objects::JClass::from(loaded))
}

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

        let class = get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity").ok()?;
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

        let class = get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity").ok()?;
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

        let class = match get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity") {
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

        let class = match get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity") {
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
        let class = get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity")?;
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

pub(crate) fn write_file_atomically<P: AsRef<std::path::Path>, C: AsRef<[u8]>>(
    path: P,
    data: C,
) -> Result<(), String> {
    let path = path.as_ref();
    let parent = path.parent().unwrap_or_else(|| std::path::Path::new(""));

    static SAVE_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let seq = SAVE_COUNTER.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let pid = std::process::id();

    let temp_name = format!(
        ".{}.{}-{}.tmp",
        path.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("temp_save"),
        pid,
        seq
    );
    let temp_path = parent.join(temp_name);

    {
        use std::io::Write;
        let mut temporary = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temp_path)
            .map_err(|e| e.to_string())?;
        temporary.write_all(data.as_ref()).map_err(|e| e.to_string())?;
        temporary.sync_all().map_err(|e| e.to_string())?;
    }
    std::fs::rename(&temp_path, path).map_err(|e| {
        format!(
            "Could not replace destination: {e}. Original preserved; temporary file: {}",
            temp_path.display()
        )
    })?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            appearance::set_app_appearance,
            appearance::get_material_palette,
            document_picker::pick_document,
            document_picker::take_open_document,
            resolve_display_name,
            resolve_file_path,
            check_storage_permission,
            request_storage_permission,
            check_file_exists,
            pagination::get_page_breaks,
            pdf_commands::render_pdf_bytes,
            pdf_commands::list_pdf_fonts,
            screenplay_commands::generate_screenplay_export,
            screenplay_commands::import_pdf_screenplay,
            actone::read_actone_bundle,
            actone::unpack_actone_bundle,
            actone::pack_actone_bundle,
            actone::save_actone_bundle,
            file_formats::import_script_content,
            file_formats::prepare_fountain_export,
        ])
        .run(tauri::generate_context!())
        .expect("Unable to launch ActOne Mobile");
}
pub mod actone;
pub mod file_formats;
pub mod pdf;
mod document_picker;
mod appearance;
pub mod pdf_commands;
pub mod pagination;
pub mod screenplay_commands;
