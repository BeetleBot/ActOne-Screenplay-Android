import { Icon } from "./Icons";

interface ToastNotificationProps {
  message: string;
  download?: { url: string; name: string } | null;
  onClose: () => void;
}

export function ToastNotification({
  message,
  download,
  onClose,
}: ToastNotificationProps) {
  if (!message) {
    return null;
  }

  return (
    <div className="toast" role="alert" onClick={onClose}>
      <span>
        {message}
        {download && (
          <>
            <br />
            <a
              className="download-link"
              href={download.url}
              download={download.name}
              onClick={(e) => e.stopPropagation()}
            >
              Download {download.name}
            </a>
          </>
        )}
      </span>

      <button
        type="button"
        className="icon-button toast-close"
        aria-label="Dismiss message"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
