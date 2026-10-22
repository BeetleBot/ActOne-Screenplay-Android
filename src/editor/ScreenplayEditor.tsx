import { useEffect, useRef, useState, type MutableRefObject } from "react";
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
import { TypewriterScroll } from "./typewriterScroll";
import { rail } from "./rail";
import { parkingEffect, parkingField, parkingHistory, type ParkedItem } from "../components/activities/activityModel";
import { installSelectionActions, SelectionContextMenu, type SelectionMenuState } from "../components/activities/SelectionActions";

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
  initialParking?: ParkedItem[];
  onParkingChange?: (items: ParkedItem[]) => void;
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
  const scrolling = useRef(new TypewriterScroll());
  const centerFrameForScroll = useRef(0);
  const propsRef = useRef(props);
  const [selectionMenu, setSelectionMenu] = useState<SelectionMenuState | null>(null);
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
          rail(() => {
            scrolling.current.navigate();
            cancelAnimationFrame(centerFrameForScroll.current);
          }),
          history(),
          parkingHistory(propsRef.current.initialParking ?? []),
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
            focus() {
              propsRef.current.onEditorFocus?.();
            },
            compositionend(_event, editor) {
              cancelAnimationFrame(centerFrame);
              centerFrame = requestAnimationFrame(() => {
                if (!destroyed && scrolling.current.canCenter) {
                  editor.dispatch({
                    effects: EditorView.scrollIntoView(editor.state.selection.main.head, { y: "center" }),
                  });
                }
              });
              centerFrameForScroll.current = centerFrame;
            },
          }),
          EditorView.updateListener.of((update) => {
            if (update.transactions.some((transaction) => transaction.effects.some((effect) => effect.is(parkingEffect)))) {
              propsRef.current.onParkingChange?.(update.state.field(parkingField));
            }
            if (update.docChanged || update.selectionSet) {
              if (update.docChanged) setSelectionMenu(null);
              const head = update.state.selection.main.head;

              if (update.docChanged) {
                propsRef.current.onChange(
                  update.state.doc.toString(),
                  head
                );
              } else {
                propsRef.current.onCursorChange(head);
              }

              if (scrolling.current.shouldCenter(update.docChanged, update.view.composing,
                update.transactions.some((transaction) => transaction.isUserEvent("move.scene")) || Boolean(update.view.dom.closest("[inert]")))) {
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
                centerFrameForScroll.current = centerFrame;
              }
            }
          }),
        ],
      }),
    });

    viewRef.current = view;
    const removeSelectionActions = installSelectionActions(view, setSelectionMenu);
    view.dispatch({
      effects: updateHideSyntaxEffect.of(propsRef.current.hideMarkup),
    });

    return () => {
      destroyed = true;
      cancelAnimationFrame(centerFrame);
      removeSelectionActions();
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
      scrolling.current.navigate();
      cancelAnimationFrame(centerFrameForScroll.current);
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
      scrolling.current.navigate();
      cancelAnimationFrame(centerFrameForScroll.current);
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
      effects: updateHideSyntaxEffect.of(hideMarkup),
    });
  }, [hideMarkup, viewRef]);


  return (
    <><section
      className="editor-host typewriter"
      ref={hostRef}
      aria-label="Screenplay writer"
    />{selectionMenu && <SelectionContextMenu menu={selectionMenu} onClose={() => setSelectionMenu(null)} />}</>
  );
}
