import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  fountainHighlightPlugin,
  lineTypesField,
  updateHideSyntaxEffect,
} from "./fountainSyntax";
import {
  screenplayTextInput,
  smartEnter,
  softwareEnter,
} from "./fountainCommands";
import { formatSelection } from "./touchCommands";
import { TypewriterScroll } from "./typewriterScroll";
import { rail, railBehaviourEffect } from "./rail";
import { autoContdField, updateAutoContdEffect } from "./autoContd";
import { cachedCharactersField, cachedLocationsField, touchAutocomplete } from "./inlineAutocomplete";
import { assistedBeforeInput, assistedInput, lineFocus, smartQuotes } from "./writingAssistance";
import type { EditorPreferences } from "../components/settings/editorPreferences";
import { parkingEffect, parkingField, parkingHistory, type ParkedItem } from "../components/activities/activityModel";
import { installSelectionActions, SelectionContextMenu, type SelectionMenuState } from "../components/activities/SelectionActions";

import { proseSoftwareEnter, proseExtensions } from "./prose/ProseEditor";

interface ScreenplayEditorProps {
  prose?: boolean;
  sessionKey: string;
  initialText: string;
  initialCursor: number;
  viewRef: MutableRefObject<EditorView | null>;
  onViewReady?: (view: EditorView | null) => void;
  onChange: (text: string, cursor: number) => void;
  onCursorChange: (cursor: number) => void;
  onUserScroll?: () => void;
  onEditorFocus?: () => void;
  hideMarkup: boolean;
  preferences: EditorPreferences;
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
  const assistance = useRef(new Compartment());
  const proseMode = useRef(new Compartment());
  propsRef.current = props;
  const assistanceExtensions = (preferences: EditorPreferences) => [
    ...(preferences.autocompleteEnabled ? [cachedCharactersField, cachedLocationsField, touchAutocomplete] : []),
    ...(preferences.smartQuotesEnabled ? [smartQuotes] : []),
    ...(preferences.lineFocusEnabled ? [lineFocus] : []),
  ];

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
          ...(propsRef.current.prose ? [proseMode.current.of(proseExtensions(propsRef.current.hideMarkup))] : [
          lineTypesField,
          fountainHighlightPlugin,
          autoContdField,
          assistance.current.of(assistanceExtensions(propsRef.current.preferences)),
          rail(() => {
            scrolling.current.navigate();
            cancelAnimationFrame(centerFrameForScroll.current);
          }, propsRef.current.preferences.railBehaviour),
          ]),
          history(),
          parkingHistory(propsRef.current.initialParking ?? []),
          keymap.of([
            ...(!propsRef.current.prose ? [
            { key: "Enter", run: smartEnter },
            { key: "(", run: (editor: EditorView) => assistedInput(editor, editor.state.selection.main.from, editor.state.selection.main.to, "(", propsRef.current.preferences) },
            { key: ")", run: (editor: EditorView) => assistedInput(editor, editor.state.selection.main.from, editor.state.selection.main.to, ")", propsRef.current.preferences) },
            ...[["Mod-b", "**"], ["Mod-i", "*"], ["Mod-u", "_"]].map(
              ([key, marker]) => ({
                key,
                run: (editor: EditorView) => {
                  formatSelection(editor, marker);
                  return true;
                },
              })
            ),
            ] : []),
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          ...(!propsRef.current.prose ? [EditorView.inputHandler.of((editor, from, to, text) => assistedInput(editor, from, to, text, propsRef.current.preferences) || screenplayTextInput(editor, from, to, text))] : []),
          EditorView.lineWrapping,
          placeholder(propsRef.current.prose ? "Start writing…" : "INT. YOUR STORY - DAY"),
          EditorView.contentAttributes.of({
            "aria-label": propsRef.current.prose ? "Prose" : "Screenplay",
            "aria-multiline": "true",
            inputmode: "text",
            autocapitalize: "sentences",
            autocorrect: "on",
            spellcheck: "false",
          }),
          EditorView.domEventHandlers({
            beforeinput(event, editor) {
              return propsRef.current.prose ? proseSoftwareEnter(editor, event) : assistedBeforeInput(editor, event, propsRef.current.preferences) || softwareEnter(editor, event);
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
    propsRef.current.onViewReady?.(view);
    const removeSelectionActions = installSelectionActions(view, setSelectionMenu);
    if (!propsRef.current.prose) view.dispatch({
      effects: [updateHideSyntaxEffect.of(propsRef.current.hideMarkup), updateAutoContdEffect.of(propsRef.current.preferences.autoContdEnabled)],
    });

    return () => {
      destroyed = true;
      cancelAnimationFrame(centerFrame);
      removeSelectionActions();
      viewRef.current = null;
      propsRef.current.onViewReady?.(null);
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
      effects: propsRef.current.prose ? proseMode.current.reconfigure(proseExtensions(hideMarkup)) : updateHideSyntaxEffect.of(hideMarkup),
    });
  }, [hideMarkup, viewRef]);

  useEffect(() => {
    if (propsRef.current.prose) return;
    viewRef.current?.dispatch({ effects: [
      railBehaviourEffect.of(props.preferences.railBehaviour),
      assistance.current.reconfigure(assistanceExtensions(props.preferences)),
      updateAutoContdEffect.of(props.preferences.autoContdEnabled),
    ] });
  }, [props.preferences, viewRef]);


  return (
    <><section
      className={`editor-host${props.prose ? " prose-cm-editor" : ""} typewriter font-${props.preferences.fontFamily}${props.preferences.lineFocusEnabled ? " line-focus" : ""}`}
      ref={hostRef}
      aria-label={props.prose ? "Prose writer" : "Screenplay writer"}
    />{selectionMenu && <SelectionContextMenu menu={selectionMenu} onClose={() => setSelectionMenu(null)} />}</>
  );
}
