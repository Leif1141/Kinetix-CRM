const DATA_EN = (() => {
/* Content for The Table: techniques, scenarios, drills. Plain data, edit freely.
   Option format: {t: your line, k: technique id, s: [rapport, information, value], re: their reaction, n: coach note} */

const TECH = {
  label:    {n: "Label", ev: "partial", src: "Voss; affect-labeling research (Lieberman et al. 2007)", what: "Name the emotion or concern you hear, without 'I'. Then stop talking.", say: "It sounds like... / It seems like... / It looks like..."},
  mirror:   {n: "Mirror", ev: "partial", src: "Voss; mimicry studies (Maddux, Mullen & Galinsky 2008)", what: "Repeat their last one to three words as a question. They elaborate without feeling interrogated.", say: "Fourteen million?"},
  calq:     {n: "Calibrated question", ev: "practitioner", src: "Voss", what: "An open 'how' or 'what' question that hands them your problem to solve. Avoid 'why': it accuses.", say: "How am I supposed to do that? / What would you need to see?"},
  audit:    {n: "Accusation audit", ev: "practitioner", src: "Voss", what: "Say the worst things they could think about you before they do. It drains the objection.", say: "You're probably thinking I'm here to lowball you."},
  noq:      {n: "No-oriented question", ev: "practitioner", src: "Voss", what: "Phrase the ask so 'no' is the agreeing answer. 'No' feels safe, 'yes' feels like commitment.", say: "Would it be a bad idea to...? / Have you given up on this?"},
  summary:  {n: "Summary", ev: "practitioner", src: "Voss ('that's right')", what: "Play back their position and feelings so accurately that they say 'that's right'. Only then propose.", say: "So what matters is A, B, and that C never happens again."},
  anchor:   {n: "First offer", ev: "strong", src: "Galinsky & Mussweiler 2001", what: "When you know the range, open first with an ambitious, defensible number. Final prices track the first offer.", say: "Based on X and Y, I'm at 24,650."},
  precise:  {n: "Precise number", ev: "strong", src: "Mason, Lee, Wiley & Ames 2013", what: "Precise offers signal homework and draw smaller counter-moves than round ones.", say: "8.4 million, not 8 or 8.5."},
  batna:    {n: "BATNA", ev: "strong", src: "Fisher & Ury; Pinkley, Neale & Bennett 1994", what: "Your best alternative sets your power. Improve it before the talk, state it as fact, never as a threat.", say: "I have a written quote 12% below what we pay today."},
  meso:     {n: "Two packages", ev: "strong", src: "Leonardelli et al. 2019 (MESOs)", what: "Offer two or three packages you value equally. Their choice reveals priorities and you look flexible without conceding.", say: "Option A or option B: which fits better?"},
  logroll:  {n: "Trade across issues", ev: "strong", src: "Integrative bargaining research (Pruitt; Thompson)", what: "Give what is cheap for you and valuable to them, take the reverse. Add issues instead of fighting over one.", say: "If term matters most to you, let's fix price and extend term."},
  iftrade:  {n: "If-then concession", ev: "practitioner", src: "Standard practice", what: "Never give without getting. Attach every concession to a condition and make concessions shrink.", say: "If I go to 25, can you drop the pledge?"},
  contingent:{n: "Contingent term", ev: "partial", src: "Bazerman & Gillespie 1999", what: "When you disagree about the future, stop arguing and bet on it: earn-outs, price protection, caps.", say: "If the volume repeats, you earn 1.2 more."},
  silence:  {n: "Silence", ev: "strong", src: "Curhan et al. 2021", what: "Pause three seconds or more after their number or your ask. Silence prompts deliberation and usually a better offer.", say: "(say nothing)"},
  interests:{n: "Interests behind positions", ev: "strong", src: "Fisher & Ury; integrative bargaining research", what: "A position is what they demand, an interest is why. Ask what the demand is protecting.", say: "What is that meant to cover?"},
  none:     {n: "No technique", ev: "", src: "", what: "", say: ""}
};

const EV = {strong: "Experimental support", partial: "Partial support", practitioner: "Practitioner"};

const SCN = [
{id: "owner", title: "The owner's number", who: "Herr Brandt, 64, founder", tag: "Buying a company", diff: 2,
 brief: "You want to buy his machine-building firm. Your analysis supports 8 to 9.5 million. He has never sold a company before.",
 facts: ["Normalised EBITDA 1.25m (last year's 1.6m includes a one-off order)", "He owns the property privately through the company", "Your financing closes at up to 9.8m all in"],
 hidden: "Would accept about 9m for the business if he keeps the property, his staff are protected and he does not feel cheated. His number comes from his tax adviser: 7x 1.6m plus 2.8m property.",
 beats: [
 {them: "I've put thirty years into this company. My number is fourteen million. I'm not here to haggle.", opts: [
  {t: "Fourteen is far above what the numbers support. Realistically we're at eight.", k: "none", s: [-2,0,-1], re: "Then we're done here. I have other interested parties.", n: "Counter-anchoring against a number he has tied to his life's work makes it about pride. You also learned nothing about where 14 comes from."},
  {t: "Thirty years. It sounds like this is about more than a price. It's about what the company stands for.", k: "label", s: [2,2,1], re: "Exactly. I built every customer relationship myself. I won't see it dismantled.", n: "Label first. He has just told you the real issue is legacy, which is cheap for you to protect and valuable to him."},
  {t: "Fourteen million?", k: "mirror", s: [1,2,0], re: "Yes. My tax adviser says firms like mine went for seven times EBITDA, and then there's the property.", n: "The mirror makes him unpack the number: a multiple plus real estate. Good information, though the emotion stays unaddressed."}]},
 {them: "So tell me. What do you think it's worth?", opts: [
  {t: "Before I give you a number: how did you arrive at fourteen?", k: "calq", s: [1,2,1], re: "Seven times last year's EBITDA of 1.6, plus the property at 2.8.", n: "You lack his reasoning, so ask before you anchor. The gap now has three parts: multiple, earnings base, property."},
  {t: "Honestly, somewhere between eight and ten.", k: "none", s: [0,-1,-2], re: "Then ten is your floor. We go up from ten.", n: "A range offered defensively is heard as its generous end. He has pocketed ten as the floor."},
  {t: "My analysis gives 8.4 million for the operating business, with the property handled separately. Let me show you how I get there.", k: "precise", s: [0,1,2], re: "8.4. That's a very exact number. Show me.", n: "A precise, justified first offer anchors and signals homework. Strong, but you committed before knowing how his number is built."}]},
 {them: "Last year we made 1.6 million. Seven times that is fair. Everyone tells me so.", opts: [
  {t: "Last year included a one-off order. Normalised EBITDA is 1.25. Your own accountant will confirm it.", k: "none", s: [-1,0,1], re: "So now you're telling me my numbers are wrong.", n: "Right on substance, costly in delivery. Facts presented as contradiction trigger defence. Let him walk there himself."},
  {t: "How should I explain the large one-off order in last year's figure to my bank?", k: "calq", s: [1,1,2], re: "Hm. That order won't repeat, true. The bank will look at that?", n: "The calibrated question makes your constraint his problem, and he reaches the normalisation on his own."},
  {t: "It seems like a lower multiple would feel like a verdict on your work.", k: "label", s: [1,1,0], re: "A bit, yes. It's not just a number to me.", n: "Accurate and it builds trust, but the earnings base is the lever here and it stays untouched."}]},
 {them: "I can't go under twelve. My wife already thinks I'm giving it away.", opts: [
  {t: "Then let's split the difference at ten and shake hands.", k: "none", s: [0,0,-2], re: "Ten and a half and we have a deal.", n: "Splitting the difference rewards the more extreme anchor and leaves value on the table: property, earn-out and his role were never traded."},
  {t: "What if the business is 8.6 at closing, you keep the property and lease it to us for ten years, and you earn up to 1.2 more if the big order repeats?", k: "contingent", s: [1,1,3], re: "So I keep the building. And if I'm right about that customer, I get paid for it. Let me take that to my adviser.", n: "Bridge the gap with structure. You disagree about the future, so bet on it. The contingent payment costs you only if he was right."},
  {t: "It sounds like you need to be able to tell your wife, and yourself, that nobody took advantage of you.", k: "label", s: [2,1,0], re: "...Yes. That's it.", n: "A true label, but late in the talk understanding has to turn into a proposal."}]}]},

{id: "adviser", title: "Offers by Friday", who: "Frau Keller, sell-side adviser", tag: "Buying a company", diff: 3,
 brief: "A structured sale process. Your indicative offer is 8.6 million. She says two bidders are higher and wants final bids by Friday.",
 facts: ["You cannot verify the other bids", "Your financing is confirmed in writing", "The seller was retraded by a buyer two years ago"],
 hidden: "One real competing bid at 9.0m from a strategic. The seller distrusts it. He cares most about closing certainty and no price cut after the LOI. She is paid on closing and wants a deal that actually closes.",
 beats: [
 {them: "I'll be direct. We have two offers above yours. Final bids are due Friday at noon.", opts: [
  {t: "Then we'll raise to 9.5 if that secures exclusivity.", k: "none", s: [0,-1,-2], re: "I'll take that back to my client. No promises on exclusivity.", n: "You bid against yourself on a claim you cannot verify. Almost a million gone, nothing learned."},
  {t: "It sounds like price is the only thing your client is weighing.", k: "label", s: [1,2,1], re: "No, not only. He cares who takes over, and about certainty of closing. But price matters.", n: "A slightly wrong label invites correction. You now have two non-price criteria you can win on."},
  {t: "Two offers above ours?", k: "mirror", s: [0,1,0], re: "Yes. I can't say more than that.", n: "A fair probe with low yield against a professional intermediary. A label about the client's priorities opens more."}]},
 {them: "Certainty matters to him. One of the bidders is a strategic with cash on the balance sheet.", opts: [
  {t: "What does certainty look like for him, in concrete terms?", k: "calq", s: [1,2,1], re: "No financing condition, short confirmatory diligence, and no retrade after the LOI. He was burned once.", n: "The question turns a vague criterion into a checklist you can meet."},
  {t: "Strategics always cut jobs. Your client should know that.", k: "none", s: [-1,0,0], re: "That's for my client to judge.", n: "Attacking the rival sounds defensive and yields nothing. Let the client's own worry do that work."},
  {t: "Our financing is fully committed as well.", k: "none", s: [0,0,1], re: "Everyone says that. Can you evidence it?", n: "Claims are cheap. Evidence beats assertion, and you still don't know what certainty means to him."}]},
 {them: "A buyer cut the price by fifteen percent two weeks before signing. He hasn't forgotten.", opts: [
  {t: "That must have been frustrating for him.", k: "none", s: [1,0,0], re: "It was. Anyway: Friday.", n: "Sympathy that leads nowhere. Tie the fear to something you can offer."},
  {t: "It seems like what he fears most is being retraded once he's committed. What if our LOI carried price protection: no reduction unless EBITDA deviates by more than five percent?", k: "contingent", s: [2,1,3], re: "That would be new. Nobody else has offered that. Put it in writing.", n: "Label the fear, then solve it with a term that costs you little if your diligence is sound. You now compete on certainty, not price."},
  {t: "We would never do that.", k: "none", s: [0,0,0], re: "Mm. They all say so.", n: "A promise without a mechanism. Turn it into a contract term."}]},
 {them: "Fine. But I still need your best number by Friday.", opts: [
  {t: "Two ways. 8.6 with price protection, a bank letter and four weeks of diligence. Or 9.1 with 0.9 of it as an earn-out. Which fits him better?", k: "meso", s: [1,1,3], re: "Two packages. I'll present both. Frankly the first may suit him better than a bigger number with strings.", n: "Two packages of equal value to you show flexibility without conceding, and his pick reveals his priorities."},
  {t: "Would it be a bad idea to give us ten days of exclusivity in return for those terms?", k: "noq", s: [1,0,2], re: "Not a bad idea in principle. Let me ask him.", n: "A no-oriented ask makes agreement feel safe. Good. Paired with a concrete package it would be stronger."},
  {t: "What do I have to bid to win?", k: "none", s: [0,1,-1], re: "More than you're bidding now.", n: "You asked her to name your price while signalling you will pay it."}]}]},

{id: "vendor", title: "The 18% renewal", who: "Mr Hale, account manager", tag: "Suppliers", diff: 1,
 brief: "Your software supplier wants 18% more at renewal. Switching would cost you about six weeks of work.",
 facts: ["A competitor quoted 12% below your current price", "Renewal date is in five weeks", "His quarter ends on the 30th"],
 hidden: "He can go to flat pricing for a three-year signature this quarter. His bonus depends on committed contract value, not this year's price.",
 beats: [
 {them: "Your renewal comes in at plus eighteen percent. It's the new list price. Everyone is getting it.", opts: [
  {t: "Eighteen percent? (Then say nothing.)", k: "silence", s: [0,2,1], re: "Well... it's list. There is some room for multi-year commitments, I suppose.", n: "Mirror, then hold the silence. He fills it with the first concession."},
  {t: "That's outrageous. We'll leave.", k: "none", s: [-2,0,0], re: "I'm sorry to hear that. The price is the price.", n: "A threat with nothing behind it. He hears this weekly, and you have spent your walk-away card without credibility."},
  {t: "Can you do ten percent?", k: "none", s: [0,0,-1], re: "I could maybe get you to fifteen.", n: "You accepted an increase as the frame and let his number anchor yours."}]},
 {them: "There's some room if you commit to three years.", opts: [
  {t: "How am I supposed to justify an increase to my board when I hold a written quote twelve percent below what we pay you today?", k: "batna", s: [0,1,3], re: "Twelve below? Okay. Let me see what I can do.", n: "Your alternative, delivered as a question and a fact. He now has to solve your problem."},
  {t: "We have other options, you know.", k: "none", s: [0,0,1], re: "Of course. Switching is painful though.", n: "Vague talk of alternatives is discounted. Specifics make them credible."},
  {t: "Three years is fine if the price is right.", k: "none", s: [0,-1,-1], re: "Great. Three years at plus twelve.", n: "You gave away term, which he values, for nothing."}]},
 {them: "I can go to plus six on a three-year term. That's my limit.", opts: [
  {t: "I appreciate you moving. It sounds like term length matters more to you than this year's price.", k: "label", s: [1,2,1], re: "Honestly, yes. My number this quarter is committed contract value.", n: "The label uncovers what he is paid on. Now you know what to trade."},
  {t: "Not good enough.", k: "none", s: [-1,0,0], re: "Then I don't know what else to offer.", n: "A rejection without direction. Tell him which problem to solve."},
  {t: "Okay, plus six.", k: "none", s: [0,0,-2], re: "Wonderful, I'll send the papers.", n: "'My limit' was his second position in three minutes. Limits announced that early rarely are."}]},
 {them: "Committed contract value is what counts for me this quarter.", opts: [
  {t: "Then here is a trade: three years, signed this quarter, at today's price, capped at three percent in years two and three, reporting module included.", k: "logroll", s: [1,0,3], re: "Flat with a cap. I need approval, but with a signature this quarter I think I can get it.", n: "Give what is cheap for you and valuable to him (term, timing). Take what you value (price, cap, scope)."},
  {t: "If I sign three years, I want minus five.", k: "iftrade", s: [0,0,2], re: "Minus five I can't do. Flat, maybe.", n: "A proper conditional trade with an ambitious anchor. It misses the extra issues that enlarge the deal."},
  {t: "Let me think about it and come back to you.", k: "none", s: [0,0,0], re: "Sure. The offer stands until the 30th.", n: "Sometimes right. Here you had the information and his quarter-end on your side."}]}]},

{id: "bank", title: "The guarantee", who: "Dr Vogt, corporate banker", tag: "Financing", diff: 3,
 brief: "The bank will finance your acquisition but demands a full personal guarantee. A second bank is two weeks behind in its process.",
 facts: ["You invest 600k of your own equity", "Leverage at closing 3.4x, under 2.5x after year two on plan", "Top customer is 28% of revenue"],
 hidden: "Committee needs a visible sign of commitment. A guarantee limited to 25% that falls away at 2.5x leverage would pass. He personally wants the deal and the account.",
 beats: [
 {them: "The committee will approve the loan. Standard terms apply: a full personal guarantee.", opts: [
  {t: "A full personal guarantee is impossible for me.", k: "none", s: [0,0,0], re: "Then I'm afraid the committee won't approve.", n: "A flat no gives him nothing to work with. Find out which risk the guarantee is covering."},
  {t: "What is the committee most worried about that the guarantee is meant to cover?", k: "interests", s: [1,3,1], re: "Frankly: that a first-time owner walks away if year one goes badly. And the customer concentration.", n: "Interests behind the position. Two specific risks, both addressable without a full guarantee."},
  {t: "Other banks don't ask for that.", k: "none", s: [-1,0,1], re: "Then you are free to talk to them.", n: "A weak version of your alternative: unspecific, and it invites exactly this reply."}]},
 {them: "The concern is commitment. A first-time owner might simply walk away.", opts: [
  {t: "You may be thinking I want the bank to carry the risk while I keep the upside. That would be a fair concern.", k: "audit", s: [2,1,1], re: "I wouldn't put it so bluntly. But yes, something like that.", n: "Say the worst thing they think before they do. The objection loses its charge and he starts defending you."},
  {t: "I'm putting in 600 thousand of my own money. Isn't that enough?", k: "none", s: [0,0,0], re: "It helps. It doesn't settle it.", n: "A good fact wasted as a rhetorical question. It asks for a judgement instead of solving his problem."},
  {t: "I would never walk away from this.", k: "none", s: [0,0,0], re: "I believe you. The committee needs more than my belief.", n: "Reassurance is not a mechanism."}]},
 {them: "So what do you propose instead?", opts: [
  {t: "Two options. A: a guarantee limited to 20% of the loan that falls away once leverage is under 2.5x. B: no guarantee, 50 basis points more margin and a cash sweep. Which is easier for the committee?", k: "meso", s: [1,1,3], re: "Option A is something I could take to committee. B, no.", n: "Two packages turn a yes-or-no into a choice, and his answer tells you where the committee's line runs."},
  {t: "A guarantee capped at ten percent.", k: "anchor", s: [0,0,1], re: "Ten is not serious. Fifty.", n: "An ambitious anchor on a single issue invites a tug of war on that issue."},
  {t: "What would you suggest?", k: "none", s: [0,1,-1], re: "Fifty percent, and a pledge on your home.", n: "You handed him the anchor on the one issue you care about most."}]},
 {them: "Option A could fly. But at thirty percent, not twenty.", opts: [
  {t: "If I go to 25, can you confirm the fall-away at 2.5x and take the pledge on my home off the table?", k: "iftrade", s: [1,0,3], re: "25 with fall-away, no pledge. I can defend that.", n: "A concession with a condition attached, and you bundled the issue that matters most to you into it."},
  {t: "Okay, thirty.", k: "none", s: [0,0,-2], re: "Good. I'll have the term sheet drawn up.", n: "His first counter is rarely his last, and you asked for nothing in return."},
  {t: "Twenty is my final offer.", k: "none", s: [-1,0,0], re: "Then we have a problem.", n: "An ultimatum when your alternative is two weeks behind. Only draw lines you can hold."}]}]},

{id: "hostile", title: "The offended owner", who: "Herr Aksoy, owner-manager", tag: "Hard conversations", diff: 3,
 brief: "You sent a written indicative offer of 6.2 million. He calls you, furious.",
 facts: ["22 employees, several for over 20 years", "Your letter contained numbers only", "You can go to 6.9 million"],
 hidden: "Would sell at around 6.7m with written two-year job commitments and his plant manager kept on. He is angry about tone, not only price.",
 beats: [
 {them: "I read your letter. Six point two million. That is an insult to me and to my people.", opts: [
  {t: "It sounds like the letter came across as disrespect for what you've built. I'm sorry it landed that way.", k: "label", s: [3,1,0], re: "It did. Thirty years, and I get two pages of figures.", n: "Emotion first. Nothing you say about numbers is heard until the anger has been acknowledged."},
  {t: "The offer is based on your own figures.", k: "none", s: [-2,0,0], re: "My figures don't show what this company is. Goodbye.", n: "Defending logic against emotion escalates it. You may be right and lose the deal."},
  {t: "What number did you expect?", k: "none", s: [0,1,-1], re: "Ten. At least.", n: "Asking for his number while he is angry invites an angry anchor you now have to work down."}]},
 {them: "Twenty-two people depend on me. And you send me a spreadsheet.", opts: [
  {t: "A spreadsheet?", k: "mirror", s: [1,2,0], re: "Yes! Not one word about the people and what happens to them.", n: "The mirror lets him say what was missing. Now you know the real gap in your letter."},
  {t: "It seems like what happens to your people matters more to you than the last euro.", k: "label", s: [2,2,1], re: "That's right.", n: "'That's right' is the signal you have understood him. It also tells you what to trade."},
  {t: "All staff will be kept on, don't worry.", k: "none", s: [0,0,0], re: "Words. I've heard words before.", n: "Early reassurance he cannot verify. Ask what proof he would need."}]},
 {them: "That's right. I need to know they are safe.", opts: [
  {t: "What would you need to see in an agreement to be sure of that?", k: "calq", s: [1,2,2], re: "Job commitments for two years. And Meier stays as plant manager.", n: "He has written your term sheet for you, and both items cost you little."},
  {t: "I promise nobody will be let go.", k: "none", s: [1,0,0], re: "I'd like to believe that.", n: "A promise you may regret, and it still isn't what he asked for: something in writing."},
  {t: "Good. Then let's get back to the price.", k: "none", s: [-1,0,0], re: "You see, that's exactly what I mean.", n: "You confirmed his fear that the people are an afterthought."}]},
 {them: "Commitments in writing and Meier stays. Then we can talk. But 6.2 is still too low.", opts: [
  {t: "So: two-year job commitments, Meier as plant manager, and a price you can defend to yourself. If I put the first two in writing, how do we close the gap on the third?", k: "summary", s: [2,1,2], re: "Come by on Thursday. Bring it in writing, and we'll go through the numbers together.", n: "Summarise, bank the cheap items, then ask him to help solve the hard one."},
  {t: "I can go to 6.8.", k: "none", s: [0,0,-2], re: "7.5 and we'll see.", n: "A 600k concession for nothing, right after he signalled that price is not his first concern."},
  {t: "Would it be a ridiculous idea to sit down Thursday with your numbers and mine side by side?", k: "noq", s: [1,1,1], re: "No. Not ridiculous. Thursday.", n: "A safe next step. Good, but the commitments he asked for go unanswered."}]}]},

{id: "car", title: "The used car", who: "Dealer, sales floor", tag: "Everyday", diff: 1,
 brief: "A three-year-old estate car, listed at 27,900. You like it and you have checked the market.",
 facts: ["Two identical models listed at 25,400 and 25,900 within 50 km", "Tyres are near the legal limit", "You can pay today"],
 hidden: "Floor is about 25,300 including new tyres. It is month end and he is one sale short of target.",
 beats: [
 {them: "Beautiful car. 27,900, and at that price it will be gone by the weekend.", opts: [
  {t: "What's your best price?", k: "none", s: [0,0,-1], re: "For you, 27,500.", n: "You asked him to anchor and he barely moved. When you know the market, open yourself."},
  {t: "I like it. Two identical cars are listed at 25,400 and 25,900 nearby and this one needs tyres. On that basis I'm at 24,650.", k: "anchor", s: [0,1,3], re: "24,650? That's a long way down.", n: "You know the range, so you anchor: ambitious, precise, with reasons he cannot dismiss."},
  {t: "It's nice, but I've seen cheaper ones.", k: "none", s: [0,0,1], re: "Cheaper isn't better. Look at the condition.", n: "A hint at your alternative without a number. He can wave it away."}]},
 {them: "24,650? I can't sell it for that. I'd lose money.", opts: [
  {t: "(Say nothing. Keep looking at him.)", k: "silence", s: [0,1,2], re: "...Look, I could do 26,900. And I'd put new tyres on.", n: "After your number, the next person to speak usually concedes. Let it be him."},
  {t: "Okay, 25,500 then.", k: "none", s: [0,0,-2], re: "Now we're talking. 27,000.", n: "You raised your own offer before he made a counter. Never bid against yourself."},
  {t: "What can you do to make this work today?", k: "calq", s: [1,1,1], re: "I could look at 27,200.", n: "A fair question, though silence would have cost you nothing and drawn more."}]},
 {them: "26,900 with new tyres. That is a good deal.", opts: [
  {t: "Thanks for moving. With the tyres I'm at 25,150, and I can sign and pay today.", k: "iftrade", s: [1,0,2], re: "You're tough. Let me talk to my manager.", n: "A smaller step than his, tied to something he wants: a sale today."},
  {t: "Let's meet in the middle: 25,775.", k: "none", s: [0,0,-1], re: "Middle of 25,775 and 26,900 is 26,340. Deal?", n: "Offer the midpoint and it becomes your new position. He splits it again."},
  {t: "I'll go and look at the other two first.", k: "batna", s: [0,0,1], re: "As you like. I can't promise it will still be here.", n: "Walking is legitimate, but you leave with his number still far from his floor."}]},
 {them: "26,400. That's as low as I can go. My manager will kill me.", opts: [
  {t: "It sounds like you're at the limit of what you can approve on price. What can you add that doesn't come out of the price: service, winter wheels, warranty?", k: "logroll", s: [1,1,3], re: "Winter wheels and the first service. And 26,000. That I can do today.", n: "When one issue is stuck, add issues. Extras cost him far less than they are worth to you."},
  {t: "25,480 is everything I have. If that can't work I understand, and I'll take the one at 25,400.", k: "batna", s: [0,0,2], re: "...25,700 and you drive it home today.", n: "A precise final number with a real alternative behind it. Credible because you would do it."},
  {t: "Fine. 26,400.", k: "none", s: [0,0,-1], re: "Congratulations. You won't regret it.", n: "'As low as I can go' came with a manager story. Test it once before you accept."}]}]},

{id: "exclusivity", title: "Ninety days", who: "Frau Lindner, co-owner", tag: "Buying a company", diff: 2,
 brief: "You have agreed a price range. Now you need exclusivity before spending 80k on due diligence. She wants to keep talking to others.",
 facts: ["Your diligence costs about 80k", "She has one other interested party, less advanced", "Her brother, the co-owner, is sceptical of any sale"],
 hidden: "Fears being locked in and then dropped. Would grant 60 days with weekly milestones and a commitment that you fund diligence immediately.",
 beats: [
 {them: "Ninety days of exclusivity? And if you walk away after ninety days, I've lost three months and my other option.", opts: [
  {t: "That's standard in every transaction.", k: "none", s: [-1,0,0], re: "It may be standard for you. It's my company.", n: "'Standard' tells her that her concern doesn't count. It invites resistance."},
  {t: "It sounds like you're worried about being locked in while I keep the freedom to leave.", k: "label", s: [2,2,0], re: "Exactly that. I carry all the risk.", n: "You named the asymmetry she feels. She can now discuss it instead of defending against it."},
  {t: "You're probably thinking: he ties me up, pokes around in my books for three months and then cuts the price.", k: "audit", s: [2,2,1], re: "(laughs) Well, yes. That's what my brother says.", n: "The accusation audit brings out the real objection and its source: the brother."}]},
 {them: "My brother says you'll tie us up and then cut the price.", opts: [
  {t: "What would he need to see to feel comfortable?", k: "calq", s: [1,2,1], re: "That you are serious. That you spend real money early and that there's a clear timetable.", n: "You now have the criteria of the absent decision-maker, in her words."},
  {t: "Your brother isn't at the table. Let's focus on us.", k: "none", s: [-2,0,0], re: "He owns forty percent. He is very much at the table.", n: "Dismissing the person behind the table is how deals die late."},
  {t: "I'd never do that.", k: "none", s: [0,0,0], re: "I'm sure. He isn't.", n: "Assurance without mechanism, again."}]},
 {them: "He wants to see that you're serious, and a clear timetable.", opts: [
  {t: "What if it's sixty days, with weekly milestones, and if I miss two in a row the exclusivity ends automatically?", k: "contingent", s: [1,1,3], re: "Sixty days with an exit if you stall. That I can sell to him.", n: "Her fear was delay without commitment. A self-executing exit answers it and costs you nothing if you perform."},
  {t: "I can do seventy-five days instead of ninety.", k: "none", s: [0,0,-1], re: "Forty-five.", n: "You conceded on length when length was not her real issue. Now you are haggling over days."},
  {t: "I'm about to spend 80 thousand on advisers. That is how serious I am.", k: "none", s: [0,0,1], re: "That's your cost. It doesn't protect me.", n: "A relevant fact framed as your sacrifice rather than her protection."}]},
 {them: "Sixty days with milestones. What do I tell the other interested party?", opts: [
  {t: "How would you like to handle them, so the door stays open if I don't deliver?", k: "calq", s: [2,1,1], re: "I'd tell them we're pausing for two months. That's honest.", n: "Letting her design the answer builds ownership of the deal. People keep agreements they shaped."},
  {t: "Tell them it's over.", k: "none", s: [-1,0,0], re: "I'll decide what I tell them.", n: "Giving orders about her alternative reminds her how much she is giving up."},
  {t: "Would it be unreasonable to sign the exclusivity this week, so my advisers can start Monday?", k: "noq", s: [1,0,2], re: "No, that's not unreasonable. Send me the draft.", n: "A no-oriented close with a concrete next step. Clean."}]}]},

{id: "nibble", title: "One more thing", who: "Seller's lawyer, signing day", tag: "Closing", diff: 2,
 brief: "Signing is tomorrow. The seller's lawyer calls with two new requests that were never discussed.",
 facts: ["Everything else is agreed and documented", "The requests are worth about 60k together", "Your financing bank has a hard date in ten days"],
 hidden: "The seller mainly wants the car for sentimental reasons. The earn-out request is the lawyer's idea. Neither is a deal breaker for them.",
 beats: [
 {them: "Before we sign: my client will keep the company car, and the earn-out threshold needs to come down by ten percent. Small things.", opts: [
  {t: "Fine, if that gets it signed.", k: "none", s: [0,0,-2], re: "Excellent. There may be one or two further small points.", n: "A free concession to a last-minute ask teaches them that asking works. More will follow."},
  {t: "It seems like something has changed on your client's side since Tuesday.", k: "label", s: [1,2,1], re: "Not changed. He's getting nervous about what he's leaving behind, I think.", n: "Late demands are often nerves, not strategy. The label finds out which you are dealing with."},
  {t: "Absolutely not. The deal is closed.", k: "none", s: [-1,0,0], re: "Then I'll have to advise my client accordingly.", n: "A flat no at signing escalates and tells you nothing about how much either point matters."}]},
 {them: "He is nervous about what he's leaving behind.", opts: [
  {t: "Which of the two matters more to him personally?", k: "calq", s: [1,3,1], re: "The car, honestly. He's driven it for nine years. The threshold was more my suggestion.", n: "Two demands rarely weigh the same. You have just learned one is sentimental and the other is the lawyer's."},
  {t: "We're all nervous. Let's just sign.", k: "none", s: [0,0,0], re: "He'd like these points addressed first.", n: "It brushes past the opening he gave you."},
  {t: "The car is worth 35 thousand. That's not a small thing.", k: "none", s: [-1,0,1], re: "Compared with the purchase price it is.", n: "True, and it turns a feeling into a fight about money."}]},
 {them: "The car matters to him. The threshold was my suggestion.", opts: [
  {t: "If he keeps the car at book value, offset against the purchase price, can we leave the earn-out exactly as agreed and sign tomorrow?", k: "iftrade", s: [1,0,3], re: "At book value, offset. I think he'll accept that.", n: "Give the item that matters to him in a way that costs you nothing, in exchange for dropping the one that matters to you."},
  {t: "He can have the car as a gesture.", k: "none", s: [1,0,-1], re: "Generous. And the threshold?", n: "A gift earns thanks, not reciprocity. Tie it to closing the other point."},
  {t: "Neither. We sign what was agreed.", k: "none", s: [-1,0,1], re: "I'll pass that on. It may delay us.", n: "Defensible, but you risk your bank date over a car he would have paid for."}]},
 {them: "And if he also wants the threshold lowered by five percent, as a compromise?", opts: [
  {t: "How am I supposed to go back to my bank with changed terms ten days before their deadline?", k: "calq", s: [0,1,2], re: "...Fair. I'll tell him the earn-out stays.", n: "The polite no. Your constraint becomes the reason, and no one loses face."},
  {t: "Five percent is acceptable.", k: "none", s: [0,0,-2], re: "Good. One last detail about the non-compete...", n: "Each concession to a nibble buys the next nibble."},
  {t: "If the threshold moves, the earn-out cap moves down with it. Shall I have that drafted?", k: "iftrade", s: [0,0,2], re: "No, no. Let's leave the earn-out as it is.", n: "Pricing the nibble makes it disappear. Slightly sharper in tone than the question."}]}]},

{id: "hire", title: "The plant manager", who: "Ms Okafor, candidate", tag: "Hiring", diff: 2,
 brief: "You want her as plant manager. Your budget is 115k base. She asks for 135k.",
 facts: ["You can add a bonus of up to 20% and a small equity-like participation", "She has a counter-offer from her current employer", "Start date matters to you: within three months"],
 hidden: "Her counter-offer is 122k. She cares most about autonomy, a real say in investment decisions and not relocating her family before summer.",
 beats: [
 {them: "I'm excited about the role. To move, I'd need 135 base.", opts: [
  {t: "Our budget is 115. That's the number.", k: "none", s: [-1,0,0], re: "Then we're quite far apart.", n: "Positional and closed. You learned nothing about what would make her move."},
  {t: "135. What makes that the right number for you?", k: "calq", s: [1,2,1], re: "My current employer has countered. And moving the family has a cost.", n: "A 'what' question, not a 'why'. Two interests surface: a competing offer and relocation."},
  {t: "It sounds like you want to be sure this move is clearly a step up, not a sideways one.", k: "label", s: [2,1,1], re: "Yes. I'm leaving something safe.", n: "A good label on the risk she feels. The calibrated question would have surfaced more facts."}]},
 {them: "My employer has countered, and moving my family has a cost.", opts: [
  {t: "Apart from salary, what would make this clearly the better job?", k: "interests", s: [1,3,1], re: "Real authority. I want to decide on the investment plan, not ask permission for every machine.", n: "Her strongest interest costs you no cash at all."},
  {t: "What is their counter-offer?", k: "none", s: [0,1,0], re: "I'd rather not say.", n: "A direct demand for her number meets a wall. Labels and open questions get there indirectly."},
  {t: "We can match whatever they offer.", k: "none", s: [0,0,-2], re: "Then 135 it is?", n: "You committed to a number you don't know."}]},
 {them: "I want real authority over the investment plan.", opts: [
  {t: "Two options. A: 118 base, 20% bonus, your own investment budget up to 250k a year. B: 126 base, 10% bonus, standard approval process. Which is closer?", k: "meso", s: [1,2,3], re: "A. Clearly A. If the budget authority is in the contract.", n: "Her choice confirms autonomy beats base salary, and you stay near budget."},
  {t: "I can go to 125.", k: "none", s: [0,0,-1], re: "130 and we're close.", n: "You moved on the one issue she ranks second and ignored the one she ranks first."},
  {t: "You'll have full authority, I promise.", k: "none", s: [1,0,0], re: "I'd need that in writing.", n: "Right instinct, no structure. Package it."}]},
 {them: "Option A works if the budget authority is in the contract. One thing: I can't relocate before the summer.", opts: [
  {t: "If you start on the first of next month, commuting until summer with a flat paid by us, do we have a deal on option A?", k: "iftrade", s: [1,0,3], re: "Yes. Send me the contract.", n: "You traded a cheap benefit for the start date you needed and closed in one move."},
  {t: "That's a problem. We need you on site.", k: "none", s: [-1,0,0], re: "Then I need to think about it again.", n: "A position stated as an obstacle, with the deal one step from done."},
  {t: "Of course, start whenever it suits you.", k: "none", s: [1,0,-2], re: "Thank you. September, then.", n: "You gave away the start date, which mattered to you, without asking for anything."}]}]},

{id: "landlord", title: "The rent letter", who: "Ms Novak, landlord", tag: "Everyday", diff: 1,
 brief: "Your landlord announces a 12% rent increase. You like the flat and have been a tenant for four years.",
 facts: ["Comparable flats nearby rent for about 5% more than you pay now", "You always paid on time", "A vacancy would cost her roughly two months of rent plus agent fees"],
 hidden: "She wants a reliable tenant and no vacancy. Would accept 4% with a two-year minimum term.",
 beats: [
 {them: "As my letter said: the rent goes up twelve percent from January. Costs have risen for everyone.", opts: [
  {t: "Twelve percent is too much. I won't pay that.", k: "none", s: [-1,0,0], re: "Then you'll have to look for something else.", n: "A refusal without an alternative puts her in the position of calling your bluff."},
  {t: "It sounds like your costs have gone up and you need the flat to cover them.", k: "label", s: [2,2,0], re: "They have. The heating system alone was eleven thousand this year.", n: "She feels heard and tells you what drives the increase. You have a fact to work with."},
  {t: "Twelve percent?", k: "mirror", s: [1,1,0], re: "Yes, twelve. It's what the market allows.", n: "It opens her up a little. The label on her costs gets further."}]},
 {them: "The new heating alone cost me eleven thousand.", opts: [
  {t: "How do I square twelve percent with the three comparable flats on this street listed at about five percent above what I pay?", k: "calq", s: [0,1,2], re: "Five? I'd have to look at those. Maybe twelve is at the upper end.", n: "Market evidence delivered as a problem for her to solve, not as an accusation."},
  {t: "The heating is your responsibility, not mine.", k: "none", s: [-2,0,0], re: "And the rent is mine to set.", n: "Legally arguable, relationally expensive. You need her goodwill."},
  {t: "I understand. Could you do ten?", k: "none", s: [0,0,-1], re: "Eleven.", n: "You anchored on her number. The comparables support five."}]},
 {them: "Maybe twelve is at the upper end. But I do need an increase.", opts: [
  {t: "What matters more to you: the highest rent, or a tenant who stays and pays on time?", k: "interests", s: [1,2,1], re: "Honestly? No trouble and no vacancy. The last change of tenant cost me three months.", n: "Her interest is security, which you can supply better than any new tenant."},
  {t: "Four years, never a late payment. That should count for something.", k: "none", s: [1,0,1], re: "It does. But costs are costs.", n: "A fair point that asks for gratitude. A question would let her state its value herself."},
  {t: "Then five percent, like the others.", k: "anchor", s: [0,0,1], re: "Eight.", n: "A defensible number, but on price alone. Her fear of vacancy is still unused."}]},
 {them: "What I want is no trouble and no vacancy.", opts: [
  {t: "Then what if I commit to stay at least two more years, in return for three percent now and nothing further in that time?", k: "logroll", s: [1,0,3], re: "Two years fixed... four percent and we have an agreement.", n: "You traded what she values (certainty) for what you value (price). Opening at three leaves room to land at four."},
  {t: "I'll pay six if that settles it.", k: "none", s: [0,0,-1], re: "Settled.", n: "Above the market evidence you yourself brought, and her main interest never entered the trade."},
  {t: "Would it be a bad idea to fix the rent for two years if I commit to stay?", k: "noq", s: [1,1,1], re: "Not a bad idea. At what rent?", n: "A good opening that lacks a number. She now anchors."}]}]}
];

/* Drills: quick reps. o: [text, 1 if best else 0, why] */
const DRILLS = [
 {id: "d1", k: "label", q: "We've been burned by consultants before. Lots of slides, nothing changed.", ask: "Pick the best label", o: [["It sounds like you're wary of paying for advice that never turns into results.", 1, "Names the concern, no 'I', invites a 'that's right'."], ["I understand, but we are different.", 0, "'I understand' plus 'but' denies the feeling and sells."], ["Why did you hire them, then?", 0, "'Why' sounds like an accusation."]]},
 {id: "d2", k: "label", q: "I just don't see how this timeline is supposed to work.", ask: "Pick the best label", o: [["It seems like the timeline is the part that worries you most.", 1, "Simple and accurate. Then go quiet."], ["Trust me, we've done it faster.", 0, "Reassurance skips the concern."], ["What exactly don't you see?", 0, "Not wrong, but interrogative where a label would open more."]]},
 {id: "d3", k: "mirror", q: "We can't move on price because of the situation with headquarters.", ask: "Pick the best mirror", o: [["The situation with headquarters?", 1, "Last few words, upward tone. They will explain it."], ["So you can't move on price?", 0, "Mirrors the part you already understand."], ["What situation?", 0, "A question, not a mirror. It works, but it sounds more like probing."]]},
 {id: "d4", k: "calq", q: "You'll have to pay the full amount up front.", ask: "Pick the best calibrated question", o: [["How am I supposed to do that when my financing pays out in stages?", 1, "Hands them your constraint as a problem to solve."], ["Why do you need it up front?", 0, "'Why' makes people defend their position."], ["Can we do half up front?", 0, "A yes/no question that concedes half immediately."]]},
 {id: "d5", k: "calq", q: "Our policy doesn't allow exceptions.", ask: "Pick the best response", o: [["What would have to be true for an exception to be considered?", 1, "Assumes a path exists and asks them to describe it."], ["Every policy has exceptions.", 0, "Contradicts them. They will defend the policy."], ["Who can I escalate this to?", 0, "Sometimes necessary, but it bypasses the person in front of you too early."]]},
 {id: "d6", k: "noq", q: "You have emailed twice. No reply for two weeks.", ask: "Pick the best follow-up line", o: [["Have you given up on this project?", 1, "A 'no'-oriented question. People rush to correct it."], ["Just checking in on my last email.", 0, "Easy to ignore a third time."], ["I really need an answer by Friday.", 0, "Pressure without leverage."]]},
 {id: "d7", k: "noq", q: "You want fifteen minutes with a busy owner.", ask: "Pick the best opener", o: [["Is now a bad time to talk?", 1, "'No' is easy to say and commits them to the call."], ["Do you have a few minutes?", 0, "Asks for a 'yes', which feels like a commitment."], ["I'll be very quick, I promise.", 0, "Not a question, and it signals low value."]]},
 {id: "d8", k: "audit", q: "You're about to ask a supplier for a 10% price cut after a year of late payments on your side.", ask: "Pick the best opening", o: [["You're going to think we have some nerve, asking for a favour after paying late all year.", 1, "Says the worst first. What follows sounds reasonable by comparison."], ["I know we've had our ups and downs.", 0, "Too soft. It doesn't name what they actually think."], ["Let's leave the past aside and look ahead.", 0, "Asks them to ignore their grievance. They won't."]]},
 {id: "d9", k: "anchor", q: "You know the market range for the item is 40 to 48. The seller asks: 'What are you thinking?'", ask: "Pick the best move", o: [["Open at 38.5 with your reasons.", 1, "You know the range, so anchor first: ambitious, precise, justified."], ["Say '40 to 45'.", 0, "They will hear 45."], ["Say 'You tell me first.'", 0, "Useful when you lack information. Here you have it."]]},
 {id: "d10", k: "anchor", q: "You have no idea what a custom piece of work usually costs. The contractor asks for your budget.", ask: "Pick the best move", o: [["Ask how they price jobs like this and what similar ones cost.", 1, "When they know far more than you, gather information before any number."], ["Name a low number to anchor.", 0, "Anchoring blind risks an absurd or an overgenerous figure."], ["State your true maximum.", 0, "Your maximum becomes the price."]]},
 {id: "d11", k: "precise", q: "You plan to offer about 250,000.", ask: "Which number is strongest?", o: [["247,500", 1, "Precise numbers imply calculation and draw smaller counters."], ["250,000", 0, "Round numbers read as estimates with room in them."], ["Somewhere around 250", 0, "'Around' announces flexibility."]]},
 {id: "d12", k: "iftrade", q: "Could you extend payment terms to 60 days?", ask: "Pick the best response", o: [["If we go to 60 days, can you commit to the two-year volume?", 1, "Every concession buys something."], ["Yes, we can do that.", 0, "A free gift. Expect another request."], ["No, 30 days is our standard.", 0, "Closes a door that could have been sold."]]},
 {id: "d13", k: "silence", q: "You've just named your price. The other side frowns and says nothing.", ask: "What now?", o: [["Wait. Count to seven in your head.", 1, "Whoever fills the silence usually concedes."], ["Add: 'but we're flexible, of course.'", 0, "You cut your own anchor."], ["Explain the price again in more detail.", 0, "Over-justifying signals doubt."]]},
 {id: "d14", k: "meso", q: "The buyer says your proposal 'doesn't quite work' and won't say why.", ask: "Pick the best move", o: [["Put two differently built packages on the table and ask which is closer.", 1, "Their choice tells you what they value without their having to say it."], ["Drop the price by five percent.", 0, "A blind concession on what may be the wrong issue."], ["Ask them to make a counter-proposal.", 0, "Reasonable, but people who won't explain often won't draft either."]]},
 {id: "d15", k: "batna", q: "You have no other offer. They ask: 'Are you talking to anyone else?'", ask: "Pick the best response", o: [["'I'm exploring a few routes. This is the one I'd most like to make work. What would it take from your side?'", 1, "Honest, no bluff, and it moves the talk back to their terms."], ["'Yes, two other serious parties.'", 0, "A lie that collapses under one follow-up question."], ["'No, you're my only option.'", 0, "Honest, and it hands over all your leverage."]]},
 {id: "d16", k: "logroll", q: "You care most about delivery date. They care most about payment speed. You're stuck on price.", ask: "Pick the best move", o: [["Offer payment in 10 days in return for guaranteed delivery by the 1st, leaving price as is.", 1, "Each side gets its top priority. Price stops being the battlefield."], ["Split the price difference.", 0, "Leaves both priorities unmet."], ["Hold firm on price until they move.", 0, "A standoff on the least important issue."]]},
 {id: "d17", k: "summary", q: "After twenty minutes, the owner has told you about his staff, his customers and his fear of being cheated.", ask: "What comes before your proposal?", o: [["A summary of all three in his words, until he says 'that's right'.", 1, "Proposals land on people who feel understood."], ["Your price, with a strong justification.", 0, "He will still be thinking about what he just told you."], ["'I understand completely.'", 0, "Claims understanding without demonstrating it."]]},
 {id: "d18", k: "contingent", q: "Seller: 'Revenue will double next year.' You think it will grow 10%.", ask: "Pick the best move", o: [["'Then let's tie part of the price to it. If it doubles, you get paid for it.'", 1, "If he believes his forecast, he should accept. If he refuses, you have learned something."], ["'That's unrealistic.'", 0, "An argument nobody can win today."], ["Pay a price based on his forecast.", 0, "You carry all the risk of his optimism."]]},
 {id: "d19", k: "interests", q: "'We need a five-year contract, no shorter.'", ask: "Pick the best response", o: [["'What does five years give you that three wouldn't?'", 1, "Finds the interest. It may be financing, planning or a bonus rule you can satisfy another way."], ["'Three is our maximum.'", 0, "Position against position."], ["'Okay, five.'", 0, "Concedes before knowing why it matters."]]},
 {id: "d20", k: "label", q: "(Long sigh.) 'Fine. Send me whatever you want.'", ask: "Pick the best response", o: [["'It sounds like I've pushed too hard and you're done with this conversation.'", 1, "Labels the negative. A grudging yes is a no that hasn't happened yet."], ["'Great, I'll send it today.'", 0, "Takes a counterfeit yes at face value."], ["'You don't sound convinced.'", 0, "Close, but 'you' statements can sound like an accusation."]]}
];

return {TECH, EV, SCN, DRILLS};
})();
