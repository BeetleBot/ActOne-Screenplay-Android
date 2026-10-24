//! Development-only stdin/stdout bridge for the browser preview.
use std::io::{Read, Write};
use actone_mobile_lib::pdf_commands::{PdfSettings, render_with_cache};

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    fountain_text: String,
    settings: PdfSettings,
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    if std::env::args().any(|arg| arg == "--fonts") {
        let mut database = cosmic_text::fontdb::Database::new();
        database.load_system_fonts();
        let mut families: Vec<String> = database.faces().flat_map(|face| {
            face.families.iter().map(|(family, _)| family.clone())
        }).collect();
        families.sort(); families.dedup();
        println!("{}", serde_json::to_string(&families)?);
        return Ok(());
    }
    let mut source = String::new();
    std::io::stdin().take(20 * 1024 * 1024).read_to_string(&mut source)?;
    if std::env::args().any(|arg| arg == "--pagination") {
        #[derive(serde::Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct PaginationRequest {
            fountain_text: String,
            settings: actone_mobile_lib::pagination::PaginationSettings,
        }
        let request: PaginationRequest = serde_json::from_str(&source)?;
        let result = actone_mobile_lib::pagination::calculate(&request.fountain_text, request.settings)
            .map_err(std::io::Error::other)?;
        println!("{}", serde_json::to_string(&result)?);
        return Ok(());
    }
    let request: Request = serde_json::from_str(&source)?;
    let bytes = render_with_cache(
        std::env::temp_dir().join("actone-pdf-preview"),
        request.fountain_text,
        request.settings,
    ).map_err(std::io::Error::other)?;
    std::io::stdout().write_all(&bytes)?;
    Ok(())
}
