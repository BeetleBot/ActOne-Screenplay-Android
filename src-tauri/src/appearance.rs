#[tauri::command]
pub fn set_app_appearance(dark: bool, background: String) -> Result<(), String> {
    if background.len() != 7 || !background.starts_with('#')
        || !background.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
    {
        return Err("Invalid appearance color".into());
    }
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JValue};
        let ctx = ndk_context::android_context();
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }.map_err(|e| e.to_string())?;
        let mut env = vm.attach_current_thread().map_err(|e| e.to_string())?;
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };
        let color = env.new_string(&background).map_err(|e| e.to_string())?;
        let class = crate::get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity")?;
        env.call_static_method(class, "setAppearance", "(Landroid/content/Context;ZLjava/lang/String;)V", &[
            JValue::Object(&context), JValue::Bool(u8::from(dark)), JValue::Object(&color),
        ]).map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "android"))]
    let _ = (dark, background);
    Ok(())
}

#[tauri::command]
pub fn get_material_palette() -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JString, JValue};
        let ctx = ndk_context::android_context();
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }.map_err(|e| e.to_string())?;
        let mut env = vm.attach_current_thread().map_err(|e| e.to_string())?;
        let context = unsafe { JObject::from_raw(ctx.context().cast()) };
        let class = crate::get_app_class(&mut env, &context, "ink/iyal/actone/mobile/MainActivity")?;
        let result = env.call_static_method(class, "getMaterialPalette", "(Landroid/content/Context;)Ljava/lang/String;", &[
            JValue::Object(&context),
        ]).map_err(|e| e.to_string())?.l().map_err(|e| e.to_string())?;
        let java_string = JString::from(result);
        let json: String = env.get_string(&java_string).map_err(|e| e.to_string())?.into();
        serde_json::from_str(&json).map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "android"))]
    Ok(serde_json::Value::Null)
}

#[cfg(all(test, not(target_os = "android")))]
mod tests {
    #[test]
    fn accepts_only_palette_hex_colors() {
        assert!(super::set_app_appearance(true, "#101010".into()).is_ok());
        for color in ["red", "#fff", "#gggggg", "", "#1234567", "é12345"] {
            assert!(super::set_app_appearance(false, color.into()).is_err());
        }
    }
}
