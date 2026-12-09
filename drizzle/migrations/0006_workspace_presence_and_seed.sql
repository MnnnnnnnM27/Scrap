CREATE TABLE public.page_presence(document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,user_id uuid NOT NULL,name text NOT NULL DEFAULT '',color text NOT NULL DEFAULT '',cursor_pos integer NOT NULL DEFAULT 0,seen_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(document_id,user_id));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.page_presence TO authenticated;
GRANT ALL ON public.page_presence TO service_role;
ALTER TABLE public.page_presence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "see page presence" ON public.page_presence FOR SELECT TO authenticated USING(public.page_access(document_id,auth.uid(),false));
CREATE POLICY "own page presence" ON public.page_presence FOR ALL TO authenticated USING(user_id=auth.uid() AND public.page_access(document_id,auth.uid(),false)) WITH CHECK(user_id=auth.uid() AND public.page_access(document_id,auth.uid(),false));
CREATE TRIGGER presence_doorbell AFTER INSERT OR UPDATE ON public.page_presence FOR EACH ROW EXECUTE FUNCTION public.workspace_doorbell();
CREATE OR REPLACE FUNCTION public.validate_workspace_page() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF TG_OP='UPDATE' AND auth.uid() IS NOT NULL AND OLD.user_id<>auth.uid() AND (NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.parent_id IS DISTINCT FROM OLD.parent_id OR NEW.folder_id IS DISTINCT FROM OLD.folder_id OR NEW.collab_token IS DISTINCT FROM OLD.collab_token OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at) THEN RAISE EXCEPTION 'Only the owner can change page access or organization'; END IF;
IF NEW.parent_id IS NOT NULL THEN
IF NEW.kind<>'page' OR NOT EXISTS(SELECT 1 FROM public.documents WHERE id=NEW.parent_id AND kind='page' AND user_id=NEW.user_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Parent must be an active page owned by the same account'; END IF;
IF EXISTS(WITH RECURSIVE a AS(SELECT id,parent_id FROM public.documents WHERE id=NEW.parent_id UNION SELECT d.id,d.parent_id FROM public.documents d JOIN a ON d.id=a.parent_id) SELECT 1 FROM a WHERE id=NEW.id) THEN RAISE EXCEPTION 'Pages cannot contain themselves'; END IF;
END IF; RETURN NEW; END $$;