export interface StructureBeat {
  label: string;
  description: string;
}

export interface StructureTemplate {
  name: string;
  description: string;
  beats: StructureBeat[];
}

export const STRUCTURE_TEMPLATES: StructureTemplate[] = [
  {
    name: "Three-Act Structure",
    description: "The foundational structure of modern Western filmmaking: setup, confrontation, and resolution.",
    beats: [
      {
        label: "Exposition/Status Quo",
        description: "Introduce the protagonist in their normal world. Establish their flaws and what they think they want.",
      },
      {
        label: "Inciting Incident (The Catalyst)",
        description: "An event occurs that shatters the status quo and presents a problem the hero cannot ignore. This forces them to act.",
      },
      {
        label: "Plot Point 1 / Break into Act II",
        description: "The protagonist makes the decision—the point of no return. They commit fully to the adventure, leaving their old life behind.",
      },
      {
        label: "Rising Action",
        description: "A series of escalating challenges and setbacks. Stakes increase with every scene.",
      },
      {
        label: "Midpoint",
        description: "The point of maximum false victory or catastrophic failure. Something major shifts, raising the stakes further.",
      },
      {
        label: "Rising Tension/Complication",
        description: "Obstacles become personal and desperate. Allies are lost; enemies grow stronger.",
      },
      {
        label: "Plot Point 2 / Crisis",
        description: "The deepest despair point (often called 'All Is Lost'). All hope seems extinguished, forcing a moment of emotional reckoning.",
      },
      {
        label: "Climax",
        description: "The ultimate showdown. The protagonist must use all they have learned to solve the central conflict permanently.",
      },
      {
        label: "Falling Action",
        description: "The immediate aftermath of the climax. Loose ends are addressed; the emotional dust settles.",
      },
      {
        label: "Resolution (The New Normal)",
        description: "Show the protagonist in their transformed life, having solved the problem and found a stable equilibrium.",
      },
    ],
  },
  {
    name: "Save the Cat!",
    description: "A highly granular 15-beat sheet designed for pacing and genre satisfaction.",
    beats: [
      {
        label: "Opening Image",
        description: "A single, visual snapshot of the protagonist's flawed 'before' life. Sets the tone.",
      },
      {
        label: "Theme Stated",
        description: "A character (often a mentor) explicitly tells the protagonist what they need to learn or realize.",
      },
      {
        label: "Setup",
        description: "The normal world is established, showing supporting characters and setting up initial conflicts.",
      },
      {
        label: "Inciting Incident (Catalyst)",
        description: "The inciting event that kicks off the story and demands action.",
      },
      {
        label: "Debate",
        description: "The protagonist resists the call or struggles with the decision to engage fully in the conflict.",
      },
      {
        label: "Break into Two",
        description: "The point of commitment. The hero leaves home/the known world for the main adventure.",
      },
      {
        label: "B Story Introduced",
        description: "Introduces the emotional thread (often a romantic interest or mentor relationship) that will teach the protagonist how to grow.",
      },
      {
        label: "Fun and Games",
        description: "The 'promise of the premise.' A series of fun, escalating scenes showing the character in their new world before the real trouble starts.",
      },
      {
        label: "Midpoint",
        description: "A false victory or a massive defeat. Stakes are raised; momentum is irreversible.",
      },
      {
        label: "Bad Guys Close In",
        description: "The external and internal pressures mount. Failure begins to loom large.",
      },
      {
        label: "All Is Lost",
        description: "The emotional low point. Everything the protagonist has built falls apart, forcing them to confront their biggest flaw/fear.",
      },
      {
        label: "Dark Night of the Soul",
        description: "A moment of quiet despair and reflection where the character finally realizes the truth they needed to learn.",
      },
      {
        label: "Break Into Three / Climax",
        description: "The hero uses their newfound knowledge in a final, desperate attempt to save the day.",
      },
      {
        label: "Final Image",
        description: "A visual mirror of the Opening Image, showing how the protagonist has fundamentally changed and improved.",
      },
    ],
  },
  {
    name: "The Hero's Journey",
    description: "Joseph Campbell's classic monomyth: separation, initiation, and return.",
    beats: [
      {
        label: "Ordinary World",
        description: "Life before the adventure. The protagonist is stable but unfulfilled.",
      },
      {
        label: "Call to Adventure",
        description: "An event disrupts stability, calling the hero to action.",
      },
      {
        label: "Refusal of the Call",
        description: "Fear, doubt, or comfort leads the hero to initially reject the journey.",
      },
      {
        label: "Meeting the Mentor",
        description: "The protagonist finds guidance and specialized knowledge from a mentor who prepares them.",
      },
      {
        label: "Crossing the Threshold",
        description: "The irreversible commitment; the hero crosses a border into the unfamiliar world.",
      },
      {
        label: "Tests, Allies, Enemies",
        description: "A montage of escalating challenges, introducing supporting characters and antagonists.",
      },
      {
        label: "The Ordeal (The Crisis)",
        description: "The central confrontation where the protagonist faces death or ultimate failure and makes a profound sacrifice.",
      },
      {
        label: "Reward/Seizing the Sword",
        description: "Surviving the ordeal grants the hero a powerful gift, knowledge, or insight.",
      },
      {
        label: "The Road Back",
        description: "The journey is now about escaping with the prize and dealing with lingering consequences.",
      },
      {
        label: "Resurrection (The Final Test)",
        description: "The ultimate test of character, proving they are worthy of their newfound status.",
      },
      {
        label: "Return with Elixir",
        description: "The hero returns to the Ordinary World, bringing back wisdom that transforms their community.",
      },
    ],
  },
  {
    name: "The Story Circle",
    description: "Dan Harmon's simplified 8-step cycle of character comfort, desire, search, and change.",
    beats: [
      {
        label: "You (The Status Quo)",
        description: "Establishing the current reality and what is wrong with it. The character is comfortable but unfulfilled.",
      },
      {
        label: "Need/Want (The Desire)",
        description: "The character recognizes their emotional void or desire for change, setting up the goal.",
      },
      {
        label: "Go (Initiation)",
        description: "Taking the first steps toward fulfilling that desire; leaving the safety of the known world.",
      },
      {
        label: "Search (Conflict & Obstacles)",
        description: "Facing internal and external resistance. The journey gets harder and more complicated.",
      },
      {
        label: "Find (The Turning Point/Truth)",
        description: "A moment where the character realizes they must change something within themselves to succeed.",
      },
      {
        label: "Take (The Price)",
        description: "Getting what was wanted, but paying a heavy, unanticipated price.",
      },
      {
        label: "Return",
        description: "Returning to their familiar world, having been altered by the experience.",
      },
      {
        label: "Change",
        description: "The character is capable of change and moves forward as a transformed individual.",
      },
    ],
  },
  {
    name: "Freytag's Pyramid",
    description: "Classical 5-part dramatic arc tracking the build, peak, and release of dramatic tension.",
    beats: [
      {
        label: "Exposition (Introduction)",
        description: "Low tension. The world is established; the stakes are introduced but remain theoretical.",
      },
      {
        label: "Rising Action (Escalation)",
        description: "Tension climbs steadily. Each beat makes things harder and raises the potential cost of failure.",
      },
      {
        label: "Climax (Peak Intensity)",
        description: "Maximum tension. The irreversible moment where everything comes to a head.",
      },
      {
        label: "Falling Action (Decompression)",
        description: "Tension drops immediately after the climax as characters deal with the immediate fallout.",
      },
      {
        label: "Dénouement/Resolution",
        description: "Very low tension. All questions are answered, and the narrative settles into its new normal state.",
      },
    ],
  },
  {
    name: "The Sequence Approach",
    description: "Frank Daniel & Paul Joseph Gulino's 8-sequence model breaking a script into mini-movies.",
    beats: [
      {
        label: "Sequence 1: Status Quo & Inciting Incident (Act I)",
        description: "Introduces the protagonist and their world. Ends with the inciting incident that disrupts their status quo.",
      },
      {
        label: "Sequence 2: Predicament & Lock In (Act I)",
        description: "The protagonist attempts to deal with the problem. Ends with a commitment that locks them into Act II.",
      },
      {
        label: "Sequence 3: First Obstacle & Raising Stakes (Act II)",
        description: "The protagonist makes their first attempt to solve the central problem. New stakes are established.",
      },
      {
        label: "Sequence 4: First Culmination / Midpoint (Act II)",
        description: "New complications arise; the first attempt fails or creates a larger problem. Reversal at the midpoint.",
      },
      {
        label: "Sequence 5: Subplot & Rising Action (Act II)",
        description: "Deeper dive into the special world, exploring subplots or a major shift in strategy.",
      },
      {
        label: "Sequence 6: Main Culmination / End of Act II (Act II)",
        description: "Stakes reach their highest point before Act III. Ends with 'All Hope Is Lost' / Act II climax.",
      },
      {
        label: "Sequence 7: New Tension & Twist (Act III)",
        description: "The protagonist grapples with the fallout. A new plan is formed propelling them toward the climax.",
      },
      {
        label: "Sequence 8: Resolution (Act III)",
        description: "The final battle or climax of the entire story, followed by the resolution and new status quo.",
      },
    ],
  },
  {
    name: "John Truby's 7 Key Steps",
    description: "Organic internal storytelling DNA connecting psychological/moral needs with external action.",
    beats: [
      {
        label: "1. Weakness and Need",
        description: "The hero begins with a psychological or moral flaw that prevents them from living a good life.",
      },
      {
        label: "2. Desire",
        description: "The hero has a specific, conscious goal that drives the plot forward.",
      },
      {
        label: "3. Opponent",
        description: "An opponent with conflicting desires actively tries to prevent the hero from reaching their goal.",
      },
      {
        label: "4. Plan",
        description: "The hero develops a strategy or series of actions to overcome the opponent.",
      },
      {
        label: "5. Battle",
        description: "The conflict escalates to a final, intense struggle between hero and opponent.",
      },
      {
        label: "6. Self-Revelation",
        description: "The hero undergoes a profound internal change, realizing the truth about their weakness and real need.",
      },
      {
        label: "7. New Equilibrium",
        description: "A new state of balance is reached, with the hero transformed because of their journey.",
      },
    ],
  },
  {
    name: "Michael Hauge's 6-Stage Journey",
    description: "Harmonizes outer visible goals with inner movement from protective identity to true essence.",
    beats: [
      {
        label: "Stage 1: Setup (0-10%)",
        description: "Introduce the hero in their everyday life, establishing their wound and current identity.",
      },
      {
        label: "Turning Point 1: Opportunity (10%)",
        description: "An event presents the hero with an opportunity leading into a new situation.",
      },
      {
        label: "Stage 2: New Situation (10-25%)",
        description: "The hero enters a new environment and adapts to unfamiliar rules.",
      },
      {
        label: "Turning Point 2: Change of Plans (25%)",
        description: "The hero establishes a clear, visible end goal, beginning the real journey.",
      },
      {
        label: "Stage 3: Progress (25-50%)",
        description: "The hero works toward their goal, believing it will be easier than it actually is.",
      },
      {
        label: "Turning Point 3: Point of No Return (50%)",
        description: "The hero fully commits to the goal and can no longer turn back.",
      },
      {
        label: "Stage 4: Complications & Stakes (50-75%)",
        description: "The outside world closes in, with mounting resistance and higher stakes.",
      },
      {
        label: "Turning Point 4: Major Setback (75%)",
        description: "A significant defeat or obstacle makes the goal seem impossible.",
      },
      {
        label: "Stage 5: The Final Push (75%-Climax)",
        description: "The hero gathers strength to put everything on the line.",
      },
      {
        label: "Turning Point 5: Climax",
        description: "The ultimate confrontation where the hero resolves the conflict.",
      },
      {
        label: "Stage 6: Aftermath (End)",
        description: "The story resolves, showing the hero in their new life living in their true essence.",
      },
    ],
  },
];

export function buildStructureFountain(template: StructureTemplate, includeHeader = true): string {
  let text = "";
  if (includeHeader) {
    text += `# ${template.name}\n`;
    if (template.description) {
      text += `= ${template.description}\n`;
    }
    text += "\n";
  }
  template.beats.forEach((beat) => {
    text += `# ${beat.label}\n`;
    if (beat.description) {
      text += `= ${beat.description}\n`;
    }
    text += "\n\n\n";
  });
  return text.trimEnd() + "\n";
}
