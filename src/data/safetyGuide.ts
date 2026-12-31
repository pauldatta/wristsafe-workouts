import type { SafetyGuideData } from '../types/workout';

export const SAFETY_GUIDE: SafetyGuideData = {
  disclaimer:
    'WristSafe Workouts shares general fitness ideas and educational tips only. It is not medical advice and does not diagnose, treat, or clear you for exercise. Always follow the specific guidance of your doctor or physiotherapist on brace wear, activity limits, and when it is safe to reload your right wrist.',

  sixRules: [
    {
      id: 'rule-zero-load',
      title: 'Zero right-wrist load',
      summary:
        'No gripping, pushing, pulling, pinching, weight-bearing, or twisting under load on the right hand or wrist.',
      cue: 'Empty right hand on every rep.',
    },
    {
      id: 'rule-zero-impact',
      title: 'Zero impact or vibration',
      summary:
        'Skip jumping, slamming, striking, and resting the braced forearm on vibrating handlebars or pads.',
      cue: 'Stay grounded and smooth.',
    },
    {
      id: 'rule-zero-fall',
      title: 'Prevent falls (no FOOSH)',
      summary:
        'Falling onto an outstretched hand is the top re-injury risk. Avoid unstable moves, box jumps, and rushed trips.',
      cue: 'Control beats speed every time.',
    },
    {
      id: 'rule-no-clench',
      title: 'Watch for secret fist-clenching',
      summary:
        'Hard left-arm lifts or tough intervals trigger motor overflow that wants to squeeze your right fist, compressing healing wrist ligaments.',
      cue: 'Soft right fingers, open palm.',
    },
    {
      id: 'rule-setup-counts',
      title: 'Setup counts as the exercise',
      summary:
        'Every move must be loaded, adjusted, unracked, performed, and put away using only your left hand and legs.',
      cue: 'If it needs two hands to set up, swap it.',
    },
    {
      id: 'rule-guard-brace',
      title: 'Keep the brace clear',
      summary:
        'Never strap cuffs, resistance bands, cable loops, machine pads, or heavy bag handles across the brace or right forearm.',
      cue: 'Nothing wrapped around the right arm.',
    },
  ],

  greenLightItems: [
    {
      id: 'gl-lower-bw',
      category: 'Lower Body',
      movement: 'Tempo squats, split squats, reverse lunges, wall sits',
      whySafe: 'Hands-free leg strength with zero bar loading and zero jumping.',
    },
    {
      id: 'gl-lower-post',
      category: 'Lower Body',
      movement: 'Glute bridges, elevated hip thrusts, towel heel-slides, kickstand hinges',
      whySafe: 'Strong posterior-chain work without barbells or right-hand gripping.',
    },
    {
      id: 'gl-lower-lh',
      category: 'Lower Body',
      movement: 'Left-hand suitcase squats, split squats, and kickstand RDLs',
      whySafe: 'One dumbbell or kettlebell in the left hand adds load plus anti-tilt core work.',
    },
    {
      id: 'gl-upper-lh',
      category: 'Upper Body',
      movement: 'Left-arm cable press, row, pulldown, DB press, chest-supported incline row',
      whySafe: 'Trains the uninjured side cleanly while the right arm stays open and relaxed.',
    },
    {
      id: 'gl-posture',
      category: 'Posture',
      movement: 'Unloaded incline Y-T-W-A, hover wall angels, scapular squeezes',
      whySafe: 'Keeps both shoulder blades active with zero weight and zero band tension.',
    },
    {
      id: 'gl-core',
      category: 'Core',
      movement: 'Dead bug, reverse crunch, hollow hold, left-arm Pallof press, suitcase march',
      whySafe: 'Deep trunk stability without hand planks, right-side planks, or hanging.',
    },
    {
      id: 'gl-side-plank-l',
      category: 'Core',
      movement: 'Left-side forearm plank only',
      whySafe: 'Only the uninjured left forearm bears weight. Never switch to the right side.',
    },
    {
      id: 'gl-cardio',
      category: 'Cardio',
      movement: 'Incline treadmill walk, seated spin or upright bike, hands-free elliptical',
      whySafe: 'Scales heart rate smoothly into Zones 1 to 4 with low or zero impact.',
    },
    {
      id: 'gl-conditioning',
      category: 'Conditioning',
      movement: 'High-knee march, squat-to-calf-raise, step-out jacks (left arm), low step-ups',
      whySafe: 'Grounded studio energy with zero jump shock and low trip risk.',
    },
    {
      id: 'gl-mobility',
      category: 'Mobility',
      movement: 'Standing cat-cow, seated figure-4, bench-elevated quad stretch, thoracic foam roll',
      whySafe: 'Skips floor-hand poses and keeps the right wrist completely free.',
    },
  ],

  hardNoItems: [
    {
      id: 'hn-floor-wb',
      category: 'Floor & Weight-Bearing',
      movement: 'Push-ups, burpees, mountain climbers, bear crawls, hand planks',
      reason: 'Loads the right wrist directly in extension and adds impact.',
      safeReplacement: 'Left-arm cable or wall press, dead bug, hollow hold.',
    },
    {
      id: 'hn-forearm-plank',
      category: 'Floor & Weight-Bearing',
      movement: 'Bilateral forearm planks and right-side forearm planks',
      reason: 'Presses bodyweight through the rigid brace and risks planting the right hand on exit.',
      safeReplacement: 'Dead bug, left-arm Pallof press, left-side forearm plank only.',
    },
    {
      id: 'hn-quadruped',
      category: 'Floor & Weight-Bearing',
      movement: 'Bird-dog, cat-cow on hands, donkey kicks, fire hydrants, downward dog, cobra',
      reason: 'Bears weight through the right hand or right forearm.',
      safeReplacement: 'Standing cat-cow, standing kickbacks, standing hip abduction.',
    },
    {
      id: 'hn-core-traps',
      category: 'Core Traps',
      movement: 'Ab wheel, captain-chair leg raises, hanging raises, seated bench knee tucks',
      reason: 'Loads the right forearm pad or forces gripping and hanging.',
      safeReplacement: 'Reverse crunch, slow alternating leg lowers, hollow hold.',
    },
    {
      id: 'hn-clasp-head',
      category: 'Core Traps',
      movement: 'Crunches with both hands clasped behind head, two-handed loaded Russian twists',
      reason: 'Flexes and tenses the right wrist reflexively.',
      safeReplacement: 'Right arm crossed on chest, left-arm cable woodchop.',
    },
    {
      id: 'hn-barbells',
      category: 'Free Weights',
      movement: 'Barbells, EZ-bars, two-handed goblet squats, Smith machine, safety squat bar',
      reason: 'Needs two-handed loading, collars, or asymmetric unracking torque.',
      safeReplacement: 'Left-hand front-rack or suitcase squats, split squats, bodyweight tempo work.',
    },
    {
      id: 'hn-bench-brace-row',
      category: 'Hidden Trap',
      movement: 'Left-arm dumbbell row braced on a bench with your right hand',
      reason: 'Classic reflex trap that puts your full upper-body weight on the braced wrist.',
      safeReplacement: 'Chest-supported incline DB row or split-stance cable row.',
    },
    {
      id: 'hn-plates-latches',
      category: 'Machine Traps',
      movement: 'Heavy 20 kg plates, spring collars, unlinked dual-handle leg press or hack squat',
      reason: 'Unsafe to load or release one-handed without tempting the right hand.',
      safeReplacement: 'Pin-loaded stacks, or verified single-handle release with plates 10 kg max.',
    },
    {
      id: 'hn-bands-cuffs',
      category: 'Bands & Straps',
      movement: 'Bilateral band pull-aparts, pull-ups, suspension straps with right hand, right-arm cuffs',
      reason: 'Grips or straps load across the right wrist, brace, or forearm.',
      safeReplacement: 'Unloaded Y-T-W-A, scapular squeezes, left-arm anchored band row.',
    },
    {
      id: 'hn-ergs',
      category: 'Cardio',
      movement: 'Rowing machine, ski trainer, air or fan bike, jump rope, battle ropes',
      reason: 'Requires bilateral grip, or swinging steel handles risk striking the braced wrist.',
      safeReplacement: 'Seated spin or upright bike, incline treadmill walk, elliptical.',
    },
    {
      id: 'hn-bike-rail',
      category: 'Cardio Traps',
      movement: 'Standing spin climbs, moving right elliptical lever, gripping right treadmill rail',
      reason: 'Transfers weight, vibration, or accidental bumps straight to the right wrist.',
      safeReplacement: 'Stay seated on the bike, hold left rail lightly, tuck right arm close.',
    },
    {
      id: 'hn-plyo-combat',
      category: 'Impact & Combat',
      movement: 'Box jumps, jump squats, plyo lunges, med ball slams, heavy bag, right-arm punches',
      reason: 'High fall risk, direct impact, or rapid deceleration whip on the wrist.',
      safeReplacement: 'Controlled low step-ups, squat-to-calf-raise, seated bike surges.',
    },
    {
      id: 'hn-mobility-traps',
      category: 'Mobility Traps',
      movement: 'Standing right-quad stretch holding foot, floor pigeon, foam rolling quads or calves',
      reason: 'Forces grabbing the ankle or propping bodyweight on both hands.',
      safeReplacement: 'Bench-elevated quad stretch, seated figure-4, thoracic foam roll only.',
    },
  ],

  cheatSheet: [
    {
      id: 'cs-pin',
      title: 'Prefer simple one-hand adjustments',
      iconKey: 'pin',
      tip: 'Pin-loaded stacks and dial resistance knobs adjust in one second with your left hand. Skip machines that need two-handed latches.',
    },
    {
      id: 'cs-weight',
      title: 'Pick dumbbells from lower tiers',
      iconKey: 'weight',
      tip: 'Grab single dumbbells from waist-height or lower racks with plenty of room. If you ever load plates, stay at 10 kg or less with your left hand only.',
    },
    {
      id: 'cs-cable',
      title: 'Smart cable station habits',
      iconKey: 'cable',
      tip: 'Pick a station already near your target height with a single D-handle clipped on. Ask staff to swap heavy overhead bars instead of wrestling one-handed.',
    },
    {
      id: 'cs-bench',
      title: 'Set benches and bikes once',
      iconKey: 'bench',
      tip: 'Ladder-slot benches adjust easily with one hand. Set spin bike seats once gently, or ask staff if a spring pin feels stiff. Clip the treadmill safety key with your left hand.',
    },
    {
      id: 'cs-floor',
      title: 'Use the 3-point floor transition',
      iconKey: 'floor',
      tip: 'Getting down and up is where most reflex slips happen. Always roll through your left side and press up strictly with your left hand.',
    },
    {
      id: 'cs-bottle',
      title: 'Bring a flip-top or straw bottle',
      iconKey: 'bottle',
      tip: 'Skip tight screw-cap bottles. Park a one-handed flip-top bottle in the left cup holder, plus a small towel to blot sweat near the brace rim.',
    },
    {
      id: 'cs-phone',
      title: 'Park your phone for left-thumb taps',
      iconKey: 'phone',
      tip: 'Rest your phone on a bench, tray, or compact stand. Every main button in WristSafe sits in the bottom-left thumb zone.',
    },
    {
      id: 'cs-bag',
      title: 'Carry a light left-shoulder bag',
      iconKey: 'bag',
      tip: 'Use a crossbody sling or light tote on your left shoulder. Avoid sliding heavy straps over your braced right wrist.',
    },
  ],

  floorTransitionSteps: {
    gettingDown: [
      'Tuck your right arm softly across your chest so it cannot reflex-reach.',
      'Step into a half-kneeling lunge beside a bench, wall, or open mat.',
      'Place only your left hand on the bench, left thigh, or mat to lower both knees.',
      'Roll smoothly onto your left hip, then onto your back or stomach.',
    ],
    gettingUp: [
      'Keep your right arm tucked close. Never push off with your right hand or fist.',
      'Roll onto your left side, then press up onto your left elbow and left hand.',
      'Step into half-kneeling using a bench or wall on your left if helpful.',
      'Drive through your legs to stand straight up.',
    ],
  },

  crossEducation: {
    title: 'Why train your left arm alone?',
    summary:
      'Training your uninjured left arm triggers a well-studied neural response called cross-education. It may help maintain some strength and muscle activation in your resting, braced right arm through shared brain-to-muscle pathways.',
    keyPoints: [
      'Driven mainly by the nervous system, keeping neural drive active while the wrist rests.',
      'Works best on matching muscle groups, such as left pressing, pulling, and curls.',
      'Slow 3-second lowering (eccentric) tempos offer a strong, joint-friendly stimulus.',
      'Has only a small effect on muscle size, and does not replace physiotherapy once the brace comes off.',
    ],
    mythBuster:
      'Worried about uneven strength? Short-term single-side training may help maintain some strength on the resting side compared with resting both sides, though results vary and your physiotherapist guides recovery once the brace comes off.',
  },

  cuffExclusionNote:
    'Right-arm cuff and strap attachments are excluded from this program for safety. Rigid wrist braces often reach mid-forearm, so strapping a cuff nearby risks awkward torque or swelling irritation without a clinician fitting it. Ask your physiotherapist before adding any above-elbow cuff work. Ankle straps are permitted strictly on the ankles for optional lower-body cable swaps.',

  braceHygiene: [
    'If cleared by your clinician, wear a thin, breathable cotton sleeve or liner under the brace during workouts and swap to a dry one right after.',
    'Blot sweat around the brace edges with a small towel during your session.',
    'Follow your clinician and manufacturer instructions for cleaning and air-drying. Never sit in a damp brace for hours.',
    'Check your skin daily for redness, chafing, blisters, or rash.',
    'Do not cinch the straps tighter before cardio. Normal exercise blood flow causes slight hand swelling.',
    'Never remove or loosen a prescribed brace against clinician advice. If it feels tight, stop, elevate, and seek clinician advice if tightness continues.',
  ],

  swellingTips: [
    'Avoid letting your braced arm dangle straight down for 30 minutes of walking. Gravity pools fluid in the hand.',
    'Keep your right elbow softly bent near 80 to 90 degrees around rib height during walks.',
    'On a seated bike, rest your right forearm on a small folded towel across your lap or stomach with zero grip.',
    'If throbbing or new swelling starts, stop the session, leave the brace as prescribed, elevate your wrist, and seek clinician advice if symptoms persist or worsen.',
    'After every session, elevate your braced wrist above heart height for 10 to 15 minutes while cooling down.',
  ],

  redFlags: [
    'Sharp, stabbing, or steadily worsening pain in the right wrist, hand, or forearm.',
    'Numbness, tingling, or pins and needles in any finger or the thumb.',
    'Fingers turning pale, bluish, unusually cold, or noticeably tighter against the brace.',
    'A sudden popping, snapping, grinding, or giving-way feeling.',
    'Any accidental bump, twist, slip, or fall onto the right hand or wrist.',
    'Dizziness, lightheadedness, chest pain, or unusual shortness of breath.',
  ],

  optionalRunChecklist: [
    'Cleared specifically by your doctor or physiotherapist.',
    'Completely pain-free before, during, and the morning after.',
    'Zero throbbing, added swelling, tightness, warmth, or tingling in the wrist or fingers.',
    'Even, predictable surface, such as a motorized treadmill with the safety clip attached.',
    'Relaxed right arm bent near 90 degrees with soft open fingers. Start with 1 to 2 minute easy jog bouts.',
  ],

  checkInGuidance: [
    {
      tier: 'green',
      label: 'Green: Feels comfortable',
      shortLabel: 'Comfy',
      description: 'Brace feels normal with no extra tightness, warmth, or throbbing.',
      actionText:
        'Comfort check only, not medical clearance. Follow your planned Gentle, Standard, or Spicy option within clinician limits. Stop and seek clinician advice for any new or worsening wrist symptoms; leave the brace as prescribed.',
    },
    {
      tier: 'amber',
      label: 'Amber: Tired, no wrist symptoms',
      shortLabel: 'Tired',
      description:
        'Low energy or general fatigue without new wrist pain, swelling, tightening, warmth, throbbing, or tingling.',
      actionText:
        'Uses gentler swaps and caps timer targets at Zone 3 as a lighter option (not exercise clearance). Stop and seek clinician advice for any new or worsening wrist symptoms; leave the brace as prescribed.',
    },
    {
      tier: 'red',
      label: 'Red: Pain, swelling, or tingling',
      shortLabel: 'Sore or swollen',
      description: 'Pain, visible swelling, numbness, tingling, or a recent bump.',
      actionText:
        'Pause training today, elevate your wrist, and check in with your doctor or physiotherapist. Log a guilt-free rest day below.',
    },
  ],
};
