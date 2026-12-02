import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import {
  emptyPresentationContent,
  normalizePresentationContent,
  type Presentation,
  type PresentationContent,
} from "./presentation-types";

function fromRow(row: Tables<"presentations">): Presentation {
  return { ...row, content: normalizePresentationContent(row.content) };
}

export async function listPresentations(): Promise<Presentation[]> {
  const { data, error } = await supabase.from("presentations").select("*").order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

export async function getPresentation(id: string): Promise<Presentation | null> {
  const { data, error } = await supabase.from("presentations").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

export async function createPresentation(): Promise<Presentation> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Not signed in");
  const content = emptyPresentationContent();
  const { data, error } = await supabase
    .from("presentations")
    .insert({ user_id: auth.user.id, title: "Untitled presentation", content: content as unknown as NonNullable<Json> })
    .select("*")
    .single();
  if (error) throw error;
  return fromRow(data);
}

export async function savePresentation(id: string, title: string, content: PresentationContent): Promise<void> {
  const { data, error } = await supabase
    .from("presentations")
    .update({ title, content: content as unknown as NonNullable<Json>, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Presentation not found");
}

export async function deletePresentation(id: string): Promise<void> {
  const { error } = await supabase.from("presentations").delete().eq("id", id);
  if (error) throw error;
}
