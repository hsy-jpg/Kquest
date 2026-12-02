-- Pilot: AI photo verification on published traditional-market Quests (LOCAL_FOOD).
-- One shared criterion fits every market Quest's PHOTO step (entrance/sign,
-- wayfinding sign, market detail, or shared display). Turn off per Quest in /admin.
-- AI checked end-to-end on 2026-12-02 with gemini-3.5-flash-lite before enabling.
update public.quests set
  ai_verification_enabled = true,
  verification_criteria = 'Taken at a traditional market: the photo clearly shows a market entrance or name sign, a wayfinding sign, or market stalls, aisles, or displayed food and goods. A photo of one stall is fine. Faces do not need to be visible.',
  updated_at = now()
where status = 'PUBLISHED'
  and quest_type = 'LOCAL_FOOD'
  and ai_verification_enabled = false;
