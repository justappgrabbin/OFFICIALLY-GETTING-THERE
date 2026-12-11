// AutoMind Personalized Construction — Context: decision-clarity
// Preserves constituent lineage & individual authority mechanics (Zero-LLM deterministic)
const META = {"name":"Decision Compass · Clarity Proof","slug":"decision-clarity-adaya-923199","ownerName":"Adaya","hdType":"Generator","authority":"Emotional","hdProfile":"4/6","dominantField":"Flow","anchorGates":[6,36,10,30,29,48],"liveSunGate":26,"dimension":"Evolution","contextKind":"decision-clarity","contextPrompt":"Evaluate two career collaboration offers under current transit","lineageNames":["Personal Decision & Transit Compass Scaffold","planner-heuristics","synthesis-operators","learned-rules"],"lineageAddresses":["scaffold://decision-support/scaffold-decision-compass","sst://mu-scope/ki:planner-heuristics.is-ik-ul/e01@068482","sst://mu-scope/ki:synthesis-operators.is-ik-ul/e01@46f3fe","sst://mu-scope/ki:learned-rules.is-ik-ul/e01@7da09c"],"authorityProtocol":"Ride the full emotional wave before locking irreversible commitments; compare clarity across two time points.","priorCompositionOutputSummary":null};

export function execute(input: { question?: string; options?: string[]; urgency?: string } = {}) {
  const question = String(input.question || META.contextPrompt || 'Clarify next meaningful step').trim();
  const options = Array.isArray(input.options) && input.options.length > 0
    ? input.options.map((o) => String(o).trim()).filter(Boolean)
    : ['Proceed incrementally', 'Pause for observation', 'Collaborate via Resonance Network'];
  const urgency = String(input.urgency || 'normal').toLowerCase();
  const waitRecommended = META.authority.toLowerCase().includes('emotional') && urgency !== 'emergency';

  const evaluatedOptions = options.map((opt, idx) => {
    const lowers = opt.toLowerCase();
    const favorsClarity = lowers.includes('wait') || lowers.includes('refine') || lowers.includes('observe') || lowers.includes('clarity');
    const favorsAction = lowers.includes('launch') || lowers.includes('build') || lowers.includes('start');
    const favorsCollab = lowers.includes('partner') || lowers.includes('co-') || lowers.includes('collaborat');
    let alignmentNote = 'Neutral structural fit';
    if (waitRecommended && favorsClarity) alignmentNote = 'Aligned with Emotional Authority wave-clarity cadence';
    else if (!waitRecommended && favorsAction) alignmentNote = 'Aligned with direct responsive momentum';
    else if (favorsCollab) alignmentNote = 'Leverages positional mesh complementarity';
    return {
      rank: idx + 1,
      option: opt,
      alignmentNote,
    };
  });

  return {
    ok: true,
    constructedFor: META.ownerName,
    contextKind: META.contextKind,
    dimension: META.dimension,
    question,
    authorityGuidance: {
      hdType: META.hdType,
      authority: META.authority,
      profile: META.hdProfile,
      protocol: META.authorityProtocol,
      waitRecommended,
    },
    positionalContext: {
      dominantField: META.dominantField,
      anchorGates: META.anchorGates,
      liveSunGate: META.liveSunGate,
    },
    evaluatedOptions,
    recommendedAction: waitRecommended
      ? 'Record your initial feeling now, revisit after one emotional cycle, then commit.'
      : 'Select the option with the clearest immediate response and verify via small real-world test.',
    constituentLineage: META.lineageNames,
  };
}
