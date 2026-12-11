// Dear Days: task data access. Row Level Security in Supabase limits every call to the signed-in user.
import { supabase } from "../supabase.js";

const COLS = "id,title,task_date,start_time,end_time,notes,priority,status,rescheduled_from";
const unwrap = ({ data, error }) => { if (error) throw error; return data; };

export const listTasks = async (build = (q) => q) => unwrap(await build(supabase.from("tasks").select(COLS)));
export const createTask = async (row) => unwrap(await supabase.from("tasks").insert(row).select(COLS).single());
export const updateTask = async (id, patch) => unwrap(await supabase.from("tasks").update(patch).eq("id", id).select(COLS).single());
export const deleteTask = async (id) => unwrap(await supabase.from("tasks").delete().eq("id", id));

// Timed tasks first (by start time), then untimed; ties by priority.
const RANK = { high: 0, medium: 1, low: 2 };
export const byTime = (a, b) =>
  (a.task_date ?? "9999").localeCompare(b.task_date ?? "9999") ||
  (a.start_time ?? "99").localeCompare(b.start_time ?? "99") ||
  RANK[a.priority] - RANK[b.priority];
