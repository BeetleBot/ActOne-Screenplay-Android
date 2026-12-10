//! Android bridge to the desktop screenplay PDF engine. Saving remains with SAF.
use std::collections::HashMap;
use base64::Engine;
use serde::Deserialize;
use tauri::Manager;
use crate::pdf;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Watermarks {
    header_enabled: bool, header_text: String, header_opacity: f32,
    footer_enabled: bool, footer_text: String, footer_opacity: f32,
    center_enabled: bool, center_type: String, center_text: String,
    center_image_data: String, center_opacity: f32, center_grayscale: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfSettings {
    #[serde(default)]
    prose: bool,
    #[serde(default)]
    prose_style: Option<String>,
    paper_size: String,
    font_family: String,
    export_title_page: bool,
    export_sections: bool,
    export_synopses: bool,
    export_scene_colors: bool,
    scene_page_breaks: bool,
    scene_number_mode: String,
    auto_contd: bool,
    element_formats: pdf::ElementFormats,
    watermark_settings: Watermarks,
    script_fonts: HashMap<String, String>,
}

#[tauri::command]
pub async fn render_pdf_bytes(
    app: tauri::AppHandle,
    fountain_text: String,
    settings: PdfSettings,
) -> Result<tauri::ipc::Response, String> {
    let cache = app.path().app_cache_dir().map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || render_with_cache(cache, fountain_text, settings))
        .await.map_err(|error| error.to_string())?
        .map(tauri::ipc::Response::new)
}

pub fn render_with_cache(cache: std::path::PathBuf, text: String, settings: PdfSettings) -> Result<Vec<u8>, String> {
    let prose = settings.prose;
    let watermark = settings.watermark_settings;
    let unique = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
        .map_err(|error| error.to_string())?.as_nanos();
    let image_path = cache.join(format!("pdf-watermark-{unique}.png"));
    let use_image = watermark.center_enabled && watermark.center_type == "image";
    if use_image {
        let encoded = watermark.center_image_data.split_once(',')
            .ok_or("Choose a watermark image on this device.")?.1;
        if encoded.len() > 16 * 1024 * 1024 { return Err("Watermark image is too large.".into()); }
        let bytes = base64::engine::general_purpose::STANDARD.decode(encoded)
            .map_err(|_| "Invalid watermark image.")?;
        let image = image::load_from_memory(&bytes).map_err(|error| error.to_string())?;
        std::fs::create_dir_all(&cache).map_err(|error| error.to_string())?;
        image.save_with_format(&image_path, image::ImageFormat::Png).map_err(|error| error.to_string())?;
    }
    let config = pdf::PdfExportConfig {
        paper_size: if settings.paper_size == "a4" { pdf::A4 } else { pdf::LETTER },
        element_formats: settings.element_formats,
        mirror_scene_numbers: match settings.scene_number_mode.as_str() {
            "mirror" => pdf::MirrorOption::Mirror,
            "left_side" => pdf::MirrorOption::LeftSide,
            _ => pdf::MirrorOption::Off,
        },
        export_font: if settings.font_family == "courier-prime-sans" {
            "courier_prime_sans".into()
        } else { "courier_prime".into() },
        export_title_page: settings.export_title_page,
        export_sections: settings.export_sections,
        export_synopses: settings.export_synopses,
        export_scene_colors: settings.export_scene_colors,
        scene_page_breaks: settings.scene_page_breaks,
        auto_contd: settings.auto_contd,
        revised_lines: vec![],
        watermark_header_enabled: watermark.header_enabled,
        watermark_header_text: watermark.header_text,
        watermark_header_opacity: (watermark.header_opacity / 100.0).clamp(0.0, 1.0),
        watermark_footer_enabled: watermark.footer_enabled,
        watermark_footer_text: watermark.footer_text,
        watermark_footer_opacity: (watermark.footer_opacity / 100.0).clamp(0.0, 1.0),
        watermark_center_enabled: watermark.center_enabled,
        watermark_center_type: watermark.center_type,
        watermark_center_text: watermark.center_text,
        watermark_center_image_path: if use_image { image_path.to_string_lossy().into_owned() } else { String::new() },
        watermark_center_opacity: (watermark.center_opacity / 100.0).clamp(0.0, 1.0),
        watermark_center_grayscale: watermark.center_grayscale,
        script_fonts: settings.script_fonts,
    };
    let result = if prose {
        let exporter = pdf::prose::export::ProsePdfExporter {
            prose_style: settings.prose_style,
            paper_size: config.paper_size,
            export_font: String::new(),
            watermark_header_enabled: config.watermark_header_enabled,
            watermark_header_text: config.watermark_header_text,
            watermark_header_opacity: config.watermark_header_opacity,
            watermark_footer_enabled: config.watermark_footer_enabled,
            watermark_footer_text: config.watermark_footer_text,
            watermark_footer_opacity: config.watermark_footer_opacity,
            watermark_center_enabled: config.watermark_center_enabled,
            watermark_center_type: config.watermark_center_type,
            watermark_center_text: config.watermark_center_text,
            watermark_center_image_path: config.watermark_center_image_path,
            watermark_center_opacity: config.watermark_center_opacity,
            watermark_center_grayscale: config.watermark_center_grayscale,
            script_fonts: config.script_fonts,
        };
        let mut bytes = Vec::new();
        exporter.export(&text, &mut bytes).map(|_| bytes).map_err(|error| error.to_string())
    } else { pdf::generate_pdf_bytes(&text, config).map_err(|error| error.to_string()) };
    if use_image { let _ = std::fs::remove_file(image_path); }
    result
}

#[tauri::command]
pub async fn list_pdf_fonts() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut database = cosmic_text::fontdb::Database::new();
        database.load_system_fonts();
        #[cfg(target_os = "android")]
        database.load_fonts_dir("/system/fonts");
        let mut families: Vec<String> = database.faces()
            .flat_map(|face| face.families.iter().map(|(family, _)| family.clone())).collect();
        families.sort(); families.dedup(); families
    }).await.map_err(|error| error.to_string())
}
