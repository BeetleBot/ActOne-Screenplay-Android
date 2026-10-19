import { useEffect, useRef, type MutableRefObject } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  fountainHighlightPlugin,
  lineTypesField,
  updateHideSyntaxEffect,
} from "./fountainSyntax";
import {
  continueParenthetical,
  screenplayTextInput,
  smartEnter,
  softwareEnter,
} from "./fountainCommands";
import { formatSelection } from "./touchCommands";

interface ScreenplayEditorProps {
  sessionKey: string;
  initialText: string;
  initialCursor: number;
  viewRef: MutableRefObject<EditorView | null>;
  onChange: (text: string, cursor: number) => void;
  onCursorChange: (cursor: number) => void;
  onUserScroll?: () => void;
  onEditorFocus?: () => void;
  hideMarkup: boolean;
}

export function ScreenplayEditor(props: ScreenplayEditorProps) {
  const {
    sessionKey,
    initialText,
    initialCursor,
    viewRef,
    hideMarkup,
  } = props;

  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    if (!hostRef.current) return;

    let centerFrame = 0;
    let destroyed = false;

    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: initialText,
        selection: { anchor: Math.min(initialCursor, initialText.length) },
        extensions: [
          lineTypesField,
          fountainHighlightPlugin,
          history(),
          keymap.of([
            { key: "Enter", run: smartEnter },
            { key: "(", run: continueParenthetical },
            ...[["Mod-b", "**"], ["Mod-i", "*"], ["Mod-u", "_"]].map(
              ([key, marker]) => ({
                key,
                run: (editor: EditorView) => {
                  formatSelection(editor, marker);
                  return true;
                },
              })
            ),
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          EditorView.inputHandler.of(screenplayTextInput),
          EditorView.lineWrapping,
          placeholder("INT. YOUR STORY - DAY"),
          EditorView.contentAttributes.of({
            "aria-label": "Screenplay",
            "aria-multiline": "true",
            autocapitalize: "off",
            autocorrect: "off",
            spellcheck: "false",
          }),
          EditorView.domEventHandlers({
            beforeinput(event, editor) {
              return softwareEnter(editor, event);
            },
            focus(event, editor) {
              propsRef.current.onEditorFocus?.();
              [0, 60, 160, 280].forEach((delay) => {
                window.setTimeout(() => {
                  if (!destroyed && editor) {
                    editor.dispatch({
                      effects: EditorView.scrollIntoView(
                        editor.state.selection.main.head,
                        { y: "center" }
                      ),
                    });
                  }
                }, delay);
              });
            },
            click(event, editor) {
              propsRef.current.onEditorFocus?.();
              [0, 60, 160, 280].forEach((delay) => {
                window.setTimeout(() => {
                  if (!destroyed && editor) {
                    editor.dispatch({
                      effects: EditorView.scrollIntoView(
                        editor.state.selection.main.head,
                        { y: "center" }
                      ),
                    });
                  }
                }, delay);
              });
            },
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged || update.selectionSet) {
              const head = update.state.selection.main.head;

              if (update.docChanged) {
                propsRef.current.onChange(
                  update.state.doc.toString(),
                  head
                );
              } else {
                propsRef.current.onCursorChange(head);
              }

              if (!update.view.composing) {
                cancelAnimationFrame(centerFrame);
                centerFrame = requestAnimationFrame(() => {
                  if (!destroyed) {
                    update.view.dispatch({
                      effects: EditorView.scrollIntoView(
                        update.view.state.selection.main.head,
                        { y: "center" }
                      ),
                    });
                  }
                });
              }
            }
          }),
        ],
      }),
    });

    viewRef.current = view;
    view.dispatch({
      effects: updateHideSyntaxEffect.of(propsRef.current.hideMarkup),
    });

    return () => {
      destroyed = true;
      cancelAnimationFrame(centerFrame);
      viewRef.current = null;
      view.destroy();
    };
  }, [sessionKey, viewRef]);

  // Listen to physical user finger scrolling and wheel gestures
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let touchStartY = 0;

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        touchStartY = event.touches[0].clientY;
      }
    };

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        const delta = Math.abs(event.touches[0].clientY - touchStartY);
        if (delta > 8) {
          propsRef.current.onUserScroll?.();
        }
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) > 5) {
        propsRef.current.onUserScroll?.();
      }
    };

    host.addEventListener("touchstart", onTouchStart, { passive: true });
    host.addEventListener("touchmove", onTouchMove, { passive: true });
    host.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      host.removeEventListener("touchstart", onTouchStart);
      host.removeEventListener("touchmove", onTouchMove);
      host.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        updateHideSyntaxEffect.of(hideMarkup),
        EditorView.scrollIntoView(
          viewRef.current.state.selection.main.head,
          { y: "center" }
        ),
      ],
    });
  }, [hideMarkup, viewRef]);

  useEffect(() => {
    const handleViewportResize = () => {
      if (!viewRef.current) return;
      viewRef.current.dispatch({
        effects: EditorView.scrollIntoView(
          viewRef.current.state.selection.main.head,
          { y: "center" }
        ),
      });
    };

    window.visualViewport?.addEventListener("resize", handleViewportResize);
    return () => {
      window.visualViewport?.removeEventListener("resize", handleViewportResize);
    };
  }, [viewRef]);

  return (
    <section
      className="editor-host typewriter"
      ref={hostRef}
      aria-label="Screenplay writer"
    />
  );
}
