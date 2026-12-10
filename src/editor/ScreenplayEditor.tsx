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
import { rail, railBehaviourEffect } from "./rail";
import { structureLines, structureLinesCompartment } from "./structureLines";
import { autoContdField, updateAutoContdEffect } from "./autoContd";
import { cachedCharactersField, cachedLocationsField, touchAutocomplete } from "./inlineAutocomplete";
import { assistedBeforeInput, assistedInput, lineFocus, smartQuotes } from "./writingAssistance";
import type { EditorPreferences } from "../components/settings/editorPreferences";
import { parkingEffect, parkingField, parkingHistory, type ParkedItem } from "../components/activities/activityModel";
import { installSelectionActions, SelectionContextMenu, type SelectionMenuState } from "../components/activities/SelectionActions";

import { proseSoftwareEnter, proseExtensions, setProseImages } from "./prose/ProseEditor";
import type { ProseImageRegistry } from "../utils/proseAssets";

interface ScreenplayEditorProps {
  prose?: boolean;
  proseImages?: ProseImageRegistry;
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
          rail(() => {}, propsRef.current.preferences.railBehaviour),
          structureLinesCompartment.of(structureLines(propsRef.current.preferences.structureLinesEnabled)),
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
          EditorView.scrollMargins.of(() => ({
            top: 72,
            bottom: Number.parseFloat(hostRef.current?.style.getPropertyValue("--dock-overlap") ?? "") || 0,
          })),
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
          }),
          EditorView.updateListener.of((update) => {
              if (propsRef.current.sessionKey !== sessionKey) return;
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
    else if (propsRef.current.proseImages) view.dispatch({
      effects: setProseImages.of(propsRef.current.proseImages),
    });

    return () => {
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
      effects: propsRef.current.prose
        ? [proseMode.current.reconfigure(proseExtensions(hideMarkup)), setProseImages.of(propsRef.current.proseImages ?? {})]
        : updateHideSyntaxEffect.of(hideMarkup),
    });
  }, [hideMarkup, viewRef]);

  useEffect(() => {
    if (!propsRef.current.prose) return;
    viewRef.current?.dispatch({ effects: setProseImages.of(props.proseImages ?? {}) });
  }, [props.proseImages, viewRef]);

  useEffect(() => {
    if (propsRef.current.prose) return;
    viewRef.current?.dispatch({ effects: [
      railBehaviourEffect.of(props.preferences.railBehaviour),
      assistance.current.reconfigure(assistanceExtensions(props.preferences)),
      updateAutoContdEffect.of(props.preferences.autoContdEnabled),
    ] });
  }, [props.preferences, viewRef]);

  useEffect(() => {
    if (!propsRef.current.prose) {
      viewRef.current?.dispatch({
        effects: structureLinesCompartment.reconfigure(structureLines(props.preferences.structureLinesEnabled)),
      });
    }
  }, [props.preferences.structureLinesEnabled, viewRef]);

  return (
    <><section
      className={`editor-host${props.prose ? " prose-cm-editor" : ""} font-${props.preferences.fontFamily}${props.preferences.lineFocusEnabled ? " line-focus" : ""}`}
      ref={hostRef}
      aria-label={props.prose ? "Prose writer" : "Screenplay writer"}
    />{selectionMenu && <SelectionContextMenu menu={selectionMenu} onClose={() => setSelectionMenu(null)} />}</>
  );
}
