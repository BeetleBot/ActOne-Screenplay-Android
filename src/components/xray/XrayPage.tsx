import { useEffect, useMemo, useRef, useState } from "react";
import { parseScreenplay } from "../../parser";
import type { Project } from "../../document/project";
import { Icon } from "../Icons";
import { DockButton, DockField, DockSurface } from "../ActionDock";
import { analyzeXray, summarizeXrayWorld, type XrayCharacter, type XrayReport } from "./xrayAnalysis";
import { type CharacterProfile, readCharacterProfile, readCharacterProfiles } from "./xrayProfiles";
import "./xrayMobile.css";

type Section = "overview" | "cast" | "world" | "method";

interface XrayPageProps {
  title: string;
  source: string;
  project: Project;
  onClose: () => void;
  onNavigate: (line: number) => void;
  onSaveProfile: (name: string, profile: CharacterProfile) => void;
}

const sections: { id: Section; label: string; icon: "chartBar" | "cast" | "world" | "info" }[] = [
  { id: "overview", label: "Overview", icon: "chartBar" },
  { id: "cast", label: "Cast", icon: "cast" },
  { id: "world", label: "World", icon: "world" },
  { id: "method", label: "Method", icon: "info" },
];

const duration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="xray-stat"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function CountRow({ label, value, total }: { label: string; value: number; total: number }) {
  const width = total > 0 ? Math.max(3, (value / total) * 100) : 0;
  return <div className="xray-count-row">
    <div className="xray-count-label"><span>{label}</span><strong>{value}</strong></div>
    <div className="xray-count-track" aria-hidden="true"><i style={{ width: `${width}%` }} /></div>
  </div>;
}

function RhythmSummary({ report }: { report: XrayReport }) {
  const scenes = report.scenes;
  const samples = scenes.length <= 28
    ? scenes
    : Array.from({ length: 28 }, (_, index) => scenes[Math.round(index * (scenes.length - 1) / 27)]);
  const maximum = Math.max(1, ...samples.map((scene) => scene.words));
  return <div className="xray-rhythm" role="img" aria-label={`Scene rhythm across ${scenes.length} scenes; bars compare scene word counts.`}>
    {samples.map((scene) => <i key={scene.number} title={`Scene ${scene.number}: ${scene.words} words`} style={{ height: `${Math.max(8, scene.words / maximum * 100)}%` }} />)}
  </div>;
}

function CharacterEditor({ name, initial, onCancel, onSave }: {
  name: string;
  initial: CharacterProfile;
  onCancel: () => void;
  onSave: (profile: CharacterProfile) => void;
}) {
  const [profile, setProfile] = useState<CharacterProfile>(initial);
  const [relationshipTarget, setRelationshipTarget] = useState("");
  const [relationshipType, setRelationshipType] = useState("");
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => { formRef.current?.querySelector<HTMLElement>("select")?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const back = (event: Event) => { event.preventDefault(); onCancel(); };
    window.addEventListener("actone:back-pressed", back);
    return () => window.removeEventListener("actone:back-pressed", back);
  }, [onCancel]);

  const update = (key: keyof CharacterProfile, value: string) => setProfile((current) => ({ ...current, [key]: value }));
  const textField = (key: "age" | "description" | "backstory" | "arc", label: string, multiline = false) => (
    <label className="xray-profile-field" key={key}>
      <span>{label}</span>
      {multiline
        ? <textarea value={profile[key] ?? ""} onChange={(event) => update(key, event.target.value)} rows={3} />
        : <input value={profile[key] ?? ""} onChange={(event) => update(key, event.target.value)} />}
    </label>
  );

  return <div className="xray-profile-overlay" role="dialog" aria-modal="true" aria-labelledby="xray-profile-title">
    <header className="xray-header">
      <DockButton label="Back to cast" icon="chevronLeft" onClick={onCancel} />
      <h1 id="xray-profile-title">Character profile</h1>
    </header>
    <div className="xray-profile-form" ref={formRef}>
      <div className="xray-profile-name">{name}</div>
      <label className="xray-profile-field"><span>Role</span>
        <select value={profile.role ?? ""} onChange={(event) => update("role", event.target.value)}>
          {["", "Protagonist", "Antagonist", "Supporting", "Minor"].map((value) => <option key={value} value={value}>{value || "Unassigned"}</option>)}
        </select>
      </label>
      <label className="xray-profile-field"><span>Gender</span>
        <select value={profile.gender ?? "unknown"} onChange={(event) => update("gender", event.target.value)}>
          {["unknown", "female", "male", "nonbinary"].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
      </label>
      {textField("age", "Age")}
      {textField("description", "Description", true)}
      {textField("backstory", "Backstory", true)}
      {textField("arc", "Character arc", true)}
      <section className="xray-profile-relations">
        <div className="xray-subsection-heading"><strong>Relationships</strong><span>{profile.relationships?.length ?? 0}</span></div>
        {(profile.relationships ?? []).map((relationship, index) => <div className="xray-relation" key={`${relationship.target}:${index}`}>
          <span><strong>{relationship.target}</strong><small>{relationship.type}</small></span>
          <DockButton label={`Remove relationship with ${relationship.target}`} icon="close" onClick={() => setProfile((current) => ({
            ...current, relationships: (current.relationships ?? []).filter((_, itemIndex) => itemIndex !== index),
          }))} />
        </div>)}
        <div className="xray-relation-add">
          <input aria-label="Related character" placeholder="Character" value={relationshipTarget} onChange={(event) => setRelationshipTarget(event.target.value)} />
          <input aria-label="Relationship" placeholder="Relationship" value={relationshipType} onChange={(event) => setRelationshipType(event.target.value)} />
          <DockButton label="Add relationship" icon="plus" disabled={!relationshipTarget.trim() || !relationshipType.trim()} onClick={() => {
            setProfile((current) => ({ ...current, relationships: [...(current.relationships ?? []), { target: relationshipTarget.trim(), type: relationshipType.trim() }] }));
            setRelationshipTarget("");
            setRelationshipType("");
          }} />
        </div>
      </section>
    </div>
    <DockSurface label="Character profile actions" className="xray-profile-dock" scrollTarget=".xray-profile-form">
      <DockButton label="Cancel profile edits" onClick={onCancel}>Cancel</DockButton>
      <DockButton label="Save character profile" tone="primary" onClick={() => onSave(profile)}>Save</DockButton>
    </DockSurface>
  </div>;
}

export function XrayPage({ title, source, project, onClose, onNavigate, onSaveProfile }: XrayPageProps) {
  const [section, setSection] = useState<Section>("overview");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [profileName, setProfileName] = useState<string | null>(null);
  const [dialogueWpm, setDialogueWpm] = useState(150);
  const [actionWpm, setActionWpm] = useState(200);
  const closeRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const report = useMemo(() => analyzeXray(parseScreenplay(source), dialogueWpm, actionWpm), [source, dialogueWpm, actionWpm]);
  const world = useMemo(() => summarizeXrayWorld(report), [report]);
  const profiles = useMemo(() => readCharacterProfiles(project), [project]);
  const filteredCharacters = useMemo(() => report.characters.filter((character) => (
    `${character.name} ${profiles[character.name]?.role ?? ""} ${profiles[character.name]?.description ?? ""}`
      .toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  )), [report.characters, profiles, query]);
  const filteredLocations = useMemo(() => world.locations.filter((location) => (
    location.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  )), [world.locations, query]);

  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (searchOpen) searchInputRef.current?.focus({ preventScroll: true }); }, [searchOpen]);
  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (profileName) setProfileName(null);
      else if (searchOpen) { setSearchOpen(false); setQuery(""); }
      else onClose();
    };
    window.addEventListener("actone:back-pressed", back);
    return () => window.removeEventListener("actone:back-pressed", back);
  }, [profileName, searchOpen, onClose]);

  const profile = profileName ? readCharacterProfile(project, profileName) : {};
  const navigateToConnection = (names: [string, string]) => {
    const connection = report.connections.find((item) => item.names[0] === names[0] && item.names[1] === names[1]);
    const scene = report.scenes.find((item) => item.number === connection?.scenes[0]);
    if (scene) onNavigate(scene.lineIndex);
  };
  const searchable = section === "cast" || section === "world";
  const words = report.words || 1;
  const balance = [
    { label: "Dialogue", words: report.dialogueWords, color: "var(--scene-color-blue)" },
    { label: "Action", words: report.actionWords, color: "var(--scene-color-orange)" },
  ];

  return <div className="xray-page" role="dialog" aria-modal="true" aria-labelledby="xray-title">
    <header className="xray-header">
      <DockButton ref={closeRef} label="Close X-Ray analysis" icon="chevronLeft" onClick={onClose} />
      <div className="xray-title"><h1 id="xray-title">X-Ray</h1><p>{title}</p></div>
    </header>
    <main className="xray-content" key={section}>
      <div className="xray-content-inner">
        {section === "overview" && <Overview report={report} balance={balance} words={words} onNavigate={onNavigate} />}
        {section === "cast" && <CastSection characters={filteredCharacters} profiles={profiles} report={report}
          query={query} onEdit={setProfileName} onNavigate={navigateToConnection} />}
        {section === "world" && <WorldSection world={world} sceneCount={report.scenes.length} locations={filteredLocations} query={query} />}
        {section === "method" && <MethodSection report={report} dialogueWpm={dialogueWpm} actionWpm={actionWpm}
          onDialogueChange={setDialogueWpm} onActionChange={setActionWpm} />}
      </div>
    </main>
    <DockSurface className="xray-dock" label="X-Ray action dock">
      {searchOpen ? <DockField className="xray-dock-search">
        <Icon name="search" size={18} />
        <input ref={searchInputRef} aria-label={`Search ${section}`} placeholder={`Search ${section}…`} value={query} onChange={(event) => setQuery(event.target.value)} />
        <DockButton label="Close search" icon="close" onClick={() => { setSearchOpen(false); setQuery(""); }} />
      </DockField> : <>
        {sections.map((item) => <DockButton key={item.id} label={item.label} icon={item.icon} aria-pressed={section === item.id} onClick={() => {
          setSection(item.id);
          setQuery("");
        }} />)}
        {searchable && <DockButton label={`Search ${section}`} icon="search" onClick={() => setSearchOpen(true)} />}
      </>}
    </DockSurface>
    {profileName && <CharacterEditor key={profileName} name={profileName} initial={profile}
      onCancel={() => setProfileName(null)} onSave={(nextProfile) => { onSaveProfile(profileName, nextProfile); setProfileName(null); }} />}
  </div>;
}

function Overview({ report, balance, words, onNavigate }: {
  report: XrayReport;
  balance: { label: string; words: number; color: string }[];
  words: number;
  onNavigate: (line: number) => void;
}) {
  return <>
    <div className="xray-section-intro"><h2>Screenplay snapshot</h2><p>Structure, pacing and dialogue at a glance.</p></div>
    <div className="xray-stats">
      <StatCard label="Scenes" value={report.scenes.length.toLocaleString()} detail="in this draft" />
      <StatCard label="Words" value={report.words.toLocaleString()} detail="dialogue + action" />
      <StatCard label="Speaking cast" value={report.characters.length.toLocaleString()} detail="unique characters" />
      <StatCard label="Reading estimate" value={duration(report.seconds)} detail="text-based estimate" />
    </div>
    <section className="xray-card">
      <div className="xray-card-heading"><div><h3>Scene rhythm</h3><p>Relative word count by scene</p></div><span className="xray-card-meta">{report.scenes.length}</span></div>
      <RhythmSummary report={report} />
    </section>
    <section className="xray-card">
      <div className="xray-card-heading"><div><h3>Writing balance</h3><p>Dialogue and action in your draft</p></div></div>
      <div className="xray-balance" role="img" aria-label={`Dialogue ${report.dialogueWords.toLocaleString()} words; action ${report.actionWords.toLocaleString()} words`}>
        {balance.map((item) => <i key={item.label} style={{ width: `${item.words / words * 100}%`, background: item.color }} />)}
      </div>
      <div className="xray-balance-legend">{balance.map((item) => <div key={item.label}><i style={{ background: item.color }} /><span>{item.label}</span><strong>{item.words.toLocaleString()}</strong></div>)}</div>
    </section>
    {report.findings.length > 0 && <section className="xray-card">
      <div className="xray-card-heading"><div><h3>Review prompts</h3><p>Potential areas to look at</p></div><span className="xray-card-meta">{report.findings.length}</span></div>
      <div className="xray-findings">{report.findings.slice(0, 8).map((finding) => <button key={`${finding.lineIndex}:${finding.title}`} onClick={() => onNavigate(finding.lineIndex)}>
        <span><strong>{finding.title}</strong><small>{finding.detail}</small></span><Icon name="chevronLeft" size={18} />
      </button>)}</div>
    </section>}
  </>;
}

function CastSection({ characters, profiles, report, query, onEdit, onNavigate }: {
  characters: XrayCharacter[];
  profiles: Record<string, CharacterProfile>;
  report: XrayReport;
  query: string;
  onEdit: (name: string) => void;
  onNavigate: (names: [string, string]) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const visibleCharacters = query.trim() || showAll ? characters : characters.slice(0, 12);
  const maxWords = Math.max(1, ...characters.map((character) => character.words));
  return <>
    <div className="xray-section-intro"><h2>Cast</h2><p>{characters.length} of {report.characters.length} speaking characters</p></div>
    <section className="xray-card xray-card-list">
      <div className="xray-card-heading"><div><h3>Dialogue by character</h3><p>Tap a character to edit their profile.</p></div></div>
      {characters.length ? <><div className="xray-character-list">{visibleCharacters.map((character, index) => <div className="xray-character" key={character.name}>
        <span className="xray-rank">{index + 1}</span>
        <button className="xray-character-main" onClick={() => onEdit(character.name)}>
          <span className="xray-character-title"><strong>{character.name}</strong><small>{profiles[character.name]?.role || `${character.scenes.length} scenes`}</small></span>
          <span className="xray-character-bar"><i style={{ width: `${character.words / maxWords * 100}%` }} /></span>
        </button>
        <span className="xray-character-count">{character.words.toLocaleString()}<small>words</small></span>
        <DockButton label={`Edit ${character.name} profile`} icon="edit" onClick={() => onEdit(character.name)} />
      </div>)}</div>{!query.trim() && characters.length > 12 && <button className="xray-expand-button" onClick={() => setShowAll((open) => !open)}>{showAll ? "Show fewer characters" : `Show all ${characters.length} characters`}</button>}</> : <p className="xray-empty">{query ? "No cast members match your search." : "Character analysis will appear once the screenplay contains dialogue."}</p>}
    </section>
    <section className="xray-card xray-card-list">
      <div className="xray-card-heading"><div><h3>Shared scenes</h3><p>Characters who speak in the same scenes.</p></div></div>
      {report.connections.length ? <div className="xray-connection-list">{report.connections.slice(0, 12).map((connection) => <button key={connection.names.join(":")} onClick={() => onNavigate(connection.names)}>
        <span><strong>{connection.names[0]}</strong><small>{connection.names[1]}</small></span>
        <span className="xray-connection-count">{connection.scenes.length}<small>{connection.scenes.length === 1 ? "scene" : "scenes"}</small></span>
        <Icon name="chevronLeft" size={18} />
      </button>)}</div> : <p className="xray-empty">No shared speaking scenes yet.</p>}
    </section>
  </>;
}

function WorldSection({ world, sceneCount, locations, query }: {
  world: ReturnType<typeof summarizeXrayWorld>;
  sceneCount: number;
  locations: { label: string; value: number }[];
  query: string;
}) {
  const [showAllLocations, setShowAllLocations] = useState(false);
  const settings = world.settings.filter((item) => item.value > 0);
  const times = world.times.filter((item) => item.value > 0);
  const visibleLocations = query.trim() || showAllLocations ? locations : locations.slice(0, 8);
  return <>
    <div className="xray-section-intro"><h2>Story world</h2><p>Locations and scene settings.</p></div>
    <section className="xray-card xray-card-list">
      <div className="xray-card-heading"><div><h3>Setting</h3><p>Interior and exterior breakdown</p></div></div>
      <div className="xray-count-list">{settings.map((item) => <CountRow key={item.label} label={item.label} value={item.value} total={sceneCount} />)}</div>
    </section>
    <section className="xray-card xray-card-list">
      <div className="xray-card-heading"><div><h3>Time of day</h3><p>When scenes take place</p></div></div>
      <div className="xray-count-list">{times.map((item) => <CountRow key={item.label} label={item.label} value={item.value} total={sceneCount} />)}</div>
    </section>
    <section className="xray-card xray-card-list">
      <div className="xray-card-heading"><div><h3>Locations</h3><p>{locations.length} of {world.locations.length} locations, ranked by scene count</p></div></div>
      {locations.length ? <><div className="xray-location-list">{visibleLocations.map((location) => <CountRow key={location.label} label={location.label} value={location.value} total={locations[0]?.value ?? 0} />)}</div>
        {!query.trim() && locations.length > 8 && <button className="xray-expand-button" onClick={() => setShowAllLocations((open) => !open)}>{showAllLocations ? "Show fewer locations" : `Show all ${locations.length} locations`}</button>}</>
        : <p className="xray-empty">{query ? "No locations match your search." : "Scene locations will appear here."}</p>}
    </section>
  </>;
}

function MethodSection({ report, dialogueWpm, actionWpm, onDialogueChange, onActionChange }: {
  report: XrayReport;
  dialogueWpm: number;
  actionWpm: number;
  onDialogueChange: (value: number) => void;
  onActionChange: (value: number) => void;
}) {
  return <>
    <div className="xray-section-intro"><h2>Method</h2><p>How X-Ray reads this screenplay.</p></div>
    <section className="xray-card">
      <div className="xray-card-heading"><div><h3>Reading estimate</h3><p>Changes as you adjust the rates below.</p></div></div>
      <div className="xray-estimate">{duration(report.seconds)}<span>approximate reading time</span></div>
    </section>
    <section className="xray-card">
      <div className="xray-card-heading"><div><h3>Reading rates</h3><p>Words per minute</p></div></div>
      <label className="xray-rate"><span>Dialogue <strong>{dialogueWpm} wpm</strong></span><input type="range" min="60" max="240" step="10" value={dialogueWpm} onChange={(event) => onDialogueChange(Number(event.target.value))} /></label>
      <label className="xray-rate"><span>Action <strong>{actionWpm} wpm</strong></span><input type="range" min="100" max="300" step="10" value={actionWpm} onChange={(event) => onActionChange(Number(event.target.value))} /></label>
    </section>
    <section className="xray-card">
      <div className="xray-card-heading"><div><h3>What X-Ray counts</h3></div></div>
      <p className="xray-method-copy">Dialogue and visible action are counted from the screenplay. Headings, character cues, parentheticals, notes, and boneyards are excluded. Cast presence is based on speaking cues.</p>
    </section>
    <section className="xray-card">
      <div className="xray-card-heading"><div><h3>Review prompts</h3></div></div>
      <p className="xray-method-copy">Prompts flag long speeches, empty scenes, extended reading estimates, and dialogue-heavy scenes. They are reminders for your review, not automated quality judgments.</p>
    </section>
  </>;
}
