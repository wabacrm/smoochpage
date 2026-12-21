# Making a SmoochPage gift feel personal

Review of local revision 91f1b1c and two desktop recordings. The MOV identifies itself as Sample · Midnight Birthday Bash. The MP4 ends in a ₹199 checkout. This identifies them by content, reversing the order in the request. The MOV shows a phone preview. The MP4 shows a wider canvas. Neither establishes actual mobile performance or conversion rates. The MP4 has no audio track.

## What to change in Midnight Birthday Bash

| Moment | MOV | MP4 | Design decision |
|---|---|---|---|
| First touch | 0–4s. Bow releases and the scene cuts to a sparse tree and greeting. | 6–9s. Bare branches fill with hearts as the name appears. | Let the arrow impact scatter petals that gather into the recipient's initial. Keep the sender's dedication visible as it settles. Use a static final composition for reduced motion. |
| Wish | 5–8s. The cake arrives complete. Buttons change the candles and slice. | 12–18s. Layers and candlelight build up to the wish. | Have the recipient light the cake with a tap. Reveal one short sender wish in the candle glow. Let the recipient choose when to blow it out. |
| Reasons | 10–13s. Text replaces balloons and the header scrolls out. | Around 24s. A burst points to a numbered message. | Reserve space for the active reason. Keep targets stable, show progress and let the recipient revisit opened notes. Test long text at large font sizes. |
| Memories | 15–17s. Abstract sunset for “Our first coffee” and small Prev/Next controls. | 30–32s. A hanging print with a real uploaded image, itself a screenshot. | Give the demo a believable photo and caption pair. Allow swipe and accessible previous/next buttons. Use a handwritten text memory when there is no photo. |
| Private note | 18–19s. Seal switches to a full letter. | 33–36s. An envelope opens, paper rises, writing begins. | Let the seal give way under the finger. Unfold the note with room to read. Preserve paragraphs. Provide immediate full text and replay. |
| Payoff | 20–22.5s. Door, cats, then finale in quick succession. | 42–54s. Door in the video opens before the kittens arrive. | Start the film when the door opens. Give it a poster and a replay option. End with the sender's own promise or a callback to the first memory. |

The timing reflects the recorded operator's taps. Do not enforce a 68-second journey. Make the next action easy to find after each reveal and keep a skip option available. Retain the existing SmoochPage storefront type and color system.

## Release priorities

1. **Make every input count.** Compare src/mohit/data/catalog.ts, src/templates/midnightbday/manifest.ts, MidnightBdayBuilder.tsx and MidnightBdayExperience.tsx. The local listing advertises an alarm and prize wheel. The builder collects both, but the experience doesn't render either. Two non-silent track choices use the same ambient start call. Check the live catalogue separately. Use distinct sample values to verify builder → preview → saved card → replay. Preserve existing card data.
2. **Protect work.** src/templates/runtime.ts keys browser drafts by template only and catches storage failure silently. Isolate by owner and draft, handle account changes, show saving/saved/retry and verify resume after simulated quota failure. MidnightBdayBuilder.tsx silently ignores edit-load failures. Prevent default content from replacing the intended edit.
3. **Make feedback truthful.** src/hooks/usePageReady.ts uses 160–220 ms timers across eight routes. In MohitTemplatesPage.tsx use actual catalogue loading on cold starts. Keep valid cached results while updating, expose retry on error. MohitCreatePage.tsx simulates percentages during local compression and palette extraction. Use “Preparing photo…” until a preview is available. Reserve percentages for measurable transfers.
4. **Give the sender specific prompts.** Replace “Balloon wish #1” with “What tiny thing do they do that you would miss?” Offer “What happened just after this photo?” and “What do you want to do together this year?” Show the corresponding scene on edit without restarting the entire experience. Separate demo data from sender inputs.
5. **Give actions a response.** Reuse src/creative/haptics.ts. Pair immediate press, focus and pending states with confirmation only after success. Examples include flower placement, photo added, link copied and draft saved. No vibration on passive navigation, autosave or every keystroke. Respect reduced motion, keyboard interaction and devices without vibration. Keep sandboxed packages isolated.
6. **Finish the purchase journey.** Before checkout show the actual personalized preview, what is included, current price and delivery method. After checkout distinguish payment verification from link creation. Provide recovery without repeat payment. Keep commercial prompts out of the recipient's personal reveal.

## Acceptance before rollout

- Test 320, 375, 390, 768 and 1280 px, short landscape, keyboard-only, reduced motion, muted, blocked video, failed requests and a slow connection. Verify full-page and embedded preview separately. Confirm haptics on a supported physical device.
- Test long names, multiline letters, no photos, one photo and all slots, rapid repeated taps, refresh during editing, sign-out and a different account on the same device. Confirm no sample names leak into published cards.
- Ask senders to make a gift without coaching. Ask recipients “Which detail felt like it could only have come from them?” Measure whether people can finish and share without help. Preserve existing private-route analytics exclusions and never collect private messages, media or recipient links for this test.

These are recommendations and proposed checks. No runtime changes, browser QA or deployment are represented by this review.
