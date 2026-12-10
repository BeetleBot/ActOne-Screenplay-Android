import { Icon } from "./Icons";

interface ProjectLandingPadProps {
  projectName: string;
  onCreateScript: () => void;
  onCreateProse: () => void;
  onCreateCanvas?: () => void;
  onImport: () => void;
}

export function ProjectLandingPad({ projectName, onCreateScript, onCreateProse, onCreateCanvas, onImport }: ProjectLandingPadProps) {
  return (
    <section className="project-landing-pad" aria-label="Project workspace">
      <div className="project-landing-content">
        <div className="project-landing-symbol"><Icon name="file" size={32} /></div>
        <h1>Create a file to start writing</h1>
        <p>Add a script or import a document into {projectName}.</p>
        <div className="project-landing-actions">
          <button type="button" onClick={onCreateScript}>
            <Icon name="file" size={24} />
            <span>Create a new script <small>.fountain</small></span>
            <Icon name="plus" />
          </button>
          <button type="button" onClick={onCreateProse}>
            <Icon name="notepad" size={24} />
            <span>Create a new prose <small>.md</small></span>
          </button>
          {onCreateCanvas && <button type="button" onClick={onCreateCanvas}>
            <Icon name="navigator" size={24} />
            <span>Create a canvas <small>.excalidraw</small></span>
          </button>}
          <button type="button" onClick={onImport}>
            <Icon name="folder" size={24} />
            <span>Import document <small>Markdown, Fountain, FDX, Fade In, PDF, Canvas</small></span>
            <Icon name="arrow" />
          </button>
        </div>
      </div>
    </section>
  );
}
