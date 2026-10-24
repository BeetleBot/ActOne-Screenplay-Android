//! Exact screenplay pagination through the desktop PDF layout engine.
use std::collections::HashMap;
use serde::{Deserialize, Serialize};
use crate::pdf;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PaginationSettings {
    paper_size: String,
    font_family: String,
    element_formats: pdf::ElementFormats,
    script_fonts: HashMap<String, String>,
    auto_contd: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaginationResult {
    /// One-based source lines, including the first body page when a title page exists.
    pub breaks: Vec<usize>,
    pub has_title_page: bool,
}

pub fn calculate(text: &str, settings: PaginationSettings) -> Result<PaginationResult, String> {
    let paper_size = match settings.paper_size.as_str() {
        "a4" => pdf::A4,
        "letter" => pdf::LETTER,
        _ => return Err("Choose A4 or US Letter for page number calculation.".into()),
    };
    let export_font = match settings.font_family.as_str() {
        "courier-prime" => "courier_prime",
        "courier-prime-sans" => "courier_prime_sans",
        _ => return Err("Unknown screenplay font.".into()),
    };
    // Match desktop useDocumentPagination: body pagination, title page excluded
    // from numbered pages, no section/synopsis export or scene-forced breaks.
    let exporter = pdf::PdfExporter {
        paper_size,
        export_font: export_font.into(),
        element_formats: settings.element_formats,
        script_fonts: settings.script_fonts,
        auto_contd: settings.auto_contd,
        ..Default::default()
    };
    let screenplay = pdf::parse(text);
    let has_title_page = screenplay.titlepage.is_some();
    let breaks = exporter.get_page_breaks(&screenplay).map_err(|error| error.to_string())?;
    Ok(PaginationResult { breaks, has_title_page })
}

#[tauri::command]
pub async fn get_page_breaks(fountain_text: String, settings: PaginationSettings) -> Result<PaginationResult, String> {
    tauri::async_runtime::spawn_blocking(move || calculate(&fountain_text, settings))
        .await.map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    fn settings(paper: &str) -> PaginationSettings {
        PaginationSettings { paper_size: paper.into(), font_family: "courier-prime-sans".into(),
            element_formats: Default::default(), script_fonts: HashMap::new(), auto_contd: true }
    }
    #[test]
    fn empty_and_single_page_documents_have_no_body_breaks() {
        for text in ["", "INT. ROOM - DAY\n\nA short action."] {
            let result = calculate(text, settings("letter")).unwrap();
            assert!(result.breaks.is_empty());
            assert!(!result.has_title_page);
        }
    }
    #[test]
    fn forced_breaks_are_one_based_source_lines() {
        let result = calculate("INT. ROOM - DAY\n\nFirst.\n\n===\n\nEXT. ROAD - NIGHT\n\nSecond.", settings("letter")).unwrap();
        assert_eq!(result.breaks, vec![7]);
    }
    #[test]
    fn title_page_is_reported_separately_from_body_page_numbers() {
        let result = calculate("Title: Film\nAuthor: Writer\n\nINT. ROOM - DAY\n\nFirst.\n\n===\n\nEXT. ROAD - NIGHT\n\nSecond.", settings("a4")).unwrap();
        assert!(result.has_title_page);
        assert_eq!(result.breaks, vec![4, 10]);
    }
    #[test]
    fn paper_sizes_produce_distinct_layouts_without_changing_source() {
        let text = format!("INT. ROOM - DAY\n\n{}", "An action paragraph.\n\n".repeat(180));
        let letter = calculate(&text, settings("letter")).unwrap();
        let a4 = calculate(&text, settings("a4")).unwrap();
        assert_ne!(letter.breaks, a4.breaks);
        assert!(letter.breaks.len() >= a4.breaks.len());
    }
    #[test]
    fn refuses_unknown_sizes_instead_of_estimating() {
        assert!(calculate("Action.", settings("unknown")).is_err());
    }
}
