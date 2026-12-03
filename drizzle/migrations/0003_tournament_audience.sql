ALTER TABLE public.tournament_members ADD COLUMN last_chat_at timestamptz, ADD COLUMN last_reaction_at timestamptz;
CREATE TABLE public.tournament_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_id uuid NOT NULL REFERENCES public.tournament_rooms(id) ON DELETE CASCADE,
 device_id uuid NOT NULL, name text NOT NULL, avatar integer NOT NULL DEFAULT 1,
 kind text NOT NULL CHECK(kind IN ('chat','reaction','cheer')), content text NOT NULL, player_id uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.tournament_events TO service_role;
ALTER TABLE public.tournament_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX tournament_events_room_idx ON public.tournament_events(room_id,created_at DESC);
CREATE INDEX tournament_events_device_idx ON public.tournament_events(device_id);
CREATE INDEX tournament_events_player_idx ON public.tournament_events(player_id);
CREATE TABLE public.tournament_predictions (
 room_id uuid NOT NULL REFERENCES public.tournament_rooms(id) ON DELETE CASCADE,
 device_id uuid NOT NULL, match_id integer NOT NULL, round integer NOT NULL, pick integer NOT NULL CHECK(pick BETWEEN 0 AND 3),
 name text NOT NULL, avatar integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(room_id, device_id, match_id, round)
);
GRANT ALL ON public.tournament_predictions TO service_role;
ALTER TABLE public.tournament_predictions ENABLE ROW LEVEL SECURITY;
CREATE INDEX tournament_predictions_device_idx ON public.tournament_predictions(device_id,room_id);
CREATE TABLE public.tournament_votes (
 room_id uuid NOT NULL REFERENCES public.tournament_rooms(id) ON DELETE CASCADE, device_id uuid NOT NULL,
 player_id uuid NOT NULL, PRIMARY KEY(room_id,device_id)
);
GRANT ALL ON public.tournament_votes TO service_role;
ALTER TABLE public.tournament_votes ENABLE ROW LEVEL SECURITY;
CREATE INDEX tournament_votes_device_idx ON public.tournament_votes(device_id,room_id);
CREATE INDEX tournament_votes_player_idx ON public.tournament_votes(player_id);
CREATE FUNCTION public.tournament_audience_submit(p_room uuid,p_device uuid,p_kind text,p_name text,p_avatar integer,p_content text DEFAULT '',p_player uuid DEFAULT NULL,p_match integer DEFAULT NULL,p_round integer DEFAULT NULL,p_pick integer DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r jsonb; m jsonb; member public.tournament_members; clock timestamptz := clock_timestamp();
BEGIN
 SELECT state INTO r FROM public.tournament_rooms WHERE id=p_room FOR SHARE;
 IF r IS NULL THEN RAISE EXCEPTION 'Tournament not found'; END IF;
 SELECT * INTO member FROM public.tournament_members WHERE room_id=p_room AND device_id=p_device FOR UPDATE;
 IF member IS NULL OR member.role <> 'spectator' THEN RAISE EXCEPTION 'Only spectators can participate in the audience'; END IF;
 IF r->>'status' = 'cancelled' THEN RAISE EXCEPTION 'Tournament cancelled'; END IF;
 IF p_kind='prediction' THEN
  SELECT value INTO m FROM jsonb_array_elements(r->'matches') WHERE (value->>'id')::integer=p_match;
  IF m IS NULL OR m->>'status'<>'playing' OR m->>'phase'<>'answer' OR (m->>'round')::integer<>p_round OR (m->>'deadline')::numeric<=extract(epoch from clock)*1000 THEN RAISE EXCEPTION 'Prediction window closed'; END IF;
  INSERT INTO public.tournament_predictions(room_id,device_id,match_id,round,pick,name,avatar) VALUES(p_room,p_device,p_match,p_round,p_pick,left(p_name,40),p_avatar) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Prediction already saved'; END IF;
 ELSIF p_kind='vote' THEN
  IF r->>'status'='done' THEN RAISE EXCEPTION 'Winner voting has closed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'players') p WHERE p->>'id'=p_player::text AND NOT (p->>'left')::boolean) THEN RAISE EXCEPTION 'Unknown competitor'; END IF;
  INSERT INTO public.tournament_votes(room_id,device_id,player_id) VALUES(p_room,p_device,p_player) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your vote is already saved'; END IF;
 ELSE
  IF p_kind='chat' THEN
   IF member.last_chat_at > clock - interval '3 seconds' THEN RAISE EXCEPTION 'Wait three seconds between chat messages'; END IF;
   UPDATE public.tournament_members SET last_chat_at=clock WHERE room_id=p_room AND device_id=p_device;
  ELSIF p_kind IN ('reaction','cheer') THEN
   IF member.last_reaction_at > clock - interval '1 second' THEN RAISE EXCEPTION 'Please pause between reactions'; END IF;
   UPDATE public.tournament_members SET last_reaction_at=clock WHERE room_id=p_room AND device_id=p_device;
   IF p_kind='cheer' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'players') p WHERE p->>'id'=p_player::text) THEN RAISE EXCEPTION 'Unknown competitor'; END IF;
  ELSE RAISE EXCEPTION 'Invalid audience action'; END IF;
  INSERT INTO public.tournament_events(room_id,device_id,name,avatar,kind,content,player_id) VALUES(p_room,p_device,left(p_name,40),p_avatar,p_kind,left(p_content,280),p_player);
 END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.tournament_audience_submit(uuid,uuid,text,text,integer,text,uuid,integer,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tournament_audience_submit(uuid,uuid,text,text,integer,text,uuid,integer,integer,integer) TO service_role;
CREATE FUNCTION public.tournament_audience_view(p_room uuid,p_device uuid,p_match integer DEFAULT 0,p_round integer DEFAULT 0)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
WITH room AS (SELECT state FROM public.tournament_rooms WHERE id=p_room),
results AS (
 SELECT p.device_id,p.name,p.avatar,p.match_id,p.round,p.pick,
 ((r.state->'bank'->(((p.match_id*17+p.round)%jsonb_array_length(r.state->'bank')))->>'answer')::integer=p.pick) AS correct
 FROM public.tournament_predictions p CROSS JOIN room r
 CROSS JOIN LATERAL (SELECT value m FROM jsonb_array_elements(r.state->'matches') WHERE (value->>'id')::integer=p.match_id) x
 WHERE p.room_id=p_room AND ((x.m->>'round')::integer>p.round OR ((x.m->>'round')::integer=p.round AND (x.m->>'phase'='reveal' OR x.m->>'status'='done')))
), leaders AS (SELECT device_id,max(name) name,max(avatar) avatar,count(*) FILTER(WHERE correct)*10 xp FROM results GROUP BY device_id ORDER BY xp DESC,device_id LIMIT 50)
SELECT jsonb_build_object(
 'chat',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at) FROM (SELECT id,device_id,name,avatar,kind,content,player_id,created_at FROM public.tournament_events WHERE room_id=p_room AND kind='chat' ORDER BY created_at DESC LIMIT 50) e),'[]'::jsonb),
 'reactions',coalesce((SELECT jsonb_agg(to_jsonb(e)) FROM (SELECT id,name,kind,content,player_id FROM public.tournament_events WHERE room_id=p_room AND kind<>'chat' AND created_at>now()-interval '15 seconds' ORDER BY created_at DESC LIMIT 20) e),'[]'::jsonb),
 'leaders',coalesce((SELECT jsonb_agg(to_jsonb(l)) FROM leaders l),'[]'::jsonb),
 'votes',coalesce((SELECT jsonb_agg(to_jsonb(v)) FROM (SELECT player_id,count(*) votes FROM public.tournament_votes WHERE room_id=p_room GROUP BY player_id) v),'[]'::jsonb),
 'myVote',(SELECT player_id FROM public.tournament_votes WHERE room_id=p_room AND device_id=p_device),
 'myPick',(SELECT pick FROM public.tournament_predictions WHERE room_id=p_room AND device_id=p_device AND match_id=p_match AND round=p_round),
 'predictions',coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT pick,count(*) votes FROM results WHERE match_id=p_match AND round=p_round GROUP BY pick) t),'[]'::jsonb)
);
$$;
REVOKE ALL ON FUNCTION public.tournament_audience_view(uuid,uuid,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tournament_audience_view(uuid,uuid,integer,integer) TO service_role;