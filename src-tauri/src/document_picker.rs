#[tauri::command]
pub async fn pick_document(name: String, mime: String) -> Result<Option<String>, String> {
    #[cfg(target_os = "android")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            use jni::objects::{JObject, JString, JValue};
            let context = ndk_context::android_context();
            let vm = unsafe { jni::JavaVM::from_raw(context.vm().cast()) }
                .map_err(|error| error.to_string())?;
            let mut env = vm.attach_current_thread().map_err(|error| error.to_string())?;
            let activity = unsafe { JObject::from_raw(context.context().cast()) };
            let class = crate::get_app_class(&mut env, &activity, "ink/iyal/actone/mobile/MainActivity")
                .map_err(|error| error.to_string())?;
            let name = env.new_string(name).map_err(|error| error.to_string())?;
            let mime = env.new_string(mime).map_err(|error| error.to_string())?;
            let value = env.call_static_method(
                class,
                "pickDocument",
                "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
                &[JValue::Object(&activity), JValue::Object(&name), JValue::Object(&mime)],
            );
            let value = match value {
                Ok(value) => value,
                Err(error) => {
                    let _ = env.exception_describe();
                    let _ = env.exception_clear();
                    return Err(format!("Could not open the Android document picker: {error}"));
                }
            };
            let value = value.l().map_err(|error| error.to_string())?;
            if value.is_null() {
                return Ok(None);
            }
            let value = JString::from(value);
            let path: String = env.get_string(&value).map_err(|error| error.to_string())?.into();
            Ok(Some(path))
        })
        .await
        .map_err(|error| error.to_string())?
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (name, mime);
        Err("The Android document picker is only available on Android.".into())
    }
}
