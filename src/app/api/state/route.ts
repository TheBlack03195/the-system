import { withUser } from "@/lib/api";
import { getState } from "@/lib/game";
export const dynamic = "force-dynamic";
export const GET = () => withUser((uid) => getState(uid));
