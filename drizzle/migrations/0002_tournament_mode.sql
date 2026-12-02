CREATE TABLE public.tournament_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE,
 host_id uuid NOT NULL, state jsonb NOT NULL, version integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.tournament_rooms TO service_role;
ALTER TABLE public.tournament_rooms ENABLE ROW LEVEL SECURITY;
CREATE INDEX tournament_rooms_host_idx ON public.tournament_rooms(host_id, created_at DESC);
CREATE TABLE public.tournament_members (
 room_id uuid NOT NULL REFERENCES public.tournament_rooms(id) ON DELETE CASCADE,
 device_id uuid NOT NULL, role text NOT NULL CHECK (role IN ('competitor','spectator')),
 last_seen timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(room_id, device_id)
);
GRANT ALL ON public.tournament_members TO service_role;
ALTER TABLE public.tournament_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX tournament_members_device_idx ON public.tournament_members(device_id, room_id);
CREATE INDEX tournament_members_presence_idx ON public.tournament_members(room_id, role, last_seen);
CREATE FUNCTION public.tournament_compare_swap(p_id uuid, p_version integer, p_state jsonb)
RETURNS boolean LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 UPDATE public.tournament_rooms SET state=p_state, version=version+1 WHERE id=p_id AND version=p_version;
 RETURN FOUND;
END; $$;
REVOKE ALL ON FUNCTION public.tournament_compare_swap(uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tournament_compare_swap(uuid,integer,jsonb) TO service_role;