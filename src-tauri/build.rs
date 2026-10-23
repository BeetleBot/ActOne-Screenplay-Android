fn main() {
    if std::env::var("PROFILE").as_deref() == Ok("release") && tauri_build::is_dev() {
        panic!("Release builds must bundle frontend assets. Enable the custom-protocol feature; use Release/android/build-release.bat.");
    }
    tauri_build::build()
}
