use tauri::ipc::Response;

#[tauri::command]
pub async fn generate_screenplay_export(
    fountain_text: String,
    format: String,
) -> Result<Response, String> {
    let bytes = tauri::async_runtime::spawn_blocking(move || {
        let screenplay = crate::pdf::parse(&fountain_text);
        match format.as_str() {
            "fdx" => Ok(crate::pdf::export_to_fdx(&screenplay).into_bytes()),
            "fadein" => {
                let xml = crate::pdf::export_to_fadein(&screenplay);
                crate::pdf::fadein_pack::pack(&xml)
            }
            _ => Err("Unsupported screenplay export format".to_string()),
        }
    })
    .await
    .map_err(|error| error.to_string())??;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn import_pdf_screenplay(bytes: Vec<u8>) -> Result<String, String> {
    if bytes.len() > 50 * 1024 * 1024 {
        return Err("PDF exceeds the 50 MB import limit".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || pdf2fountain::parse_pdf_to_fountain(&bytes))
        .await
        .map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_unsupported_export_format() {
        let result = tauri::async_runtime::block_on(generate_screenplay_export(
            "INT. ROOM - DAY".to_string(),
            "pdf".to_string(),
        ));
        assert!(result.is_err());
    }

    #[test]
    fn rejects_invalid_pdf_bytes() {
        let result = tauri::async_runtime::block_on(import_pdf_screenplay(b"not a PDF".to_vec()));
        assert!(result.is_err());
    }
}
