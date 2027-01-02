// WHERE THE WISHLIST LEARNS WHO IS LOGGED IN. In Bab 14 this function
// answered null, always; Bab 15 gave it the session, and the feature came
// alive. The token stays in memory (src/features/auth/session-manager.ts):
// it is read here to know whether there is one, never copied into the query
// cache, a mutation's variables or AsyncStorage.
import { session } from "@/features/auth/session";

/** The access token of the signed-in buyer, or null when nobody is. */
export const getAccessToken = (): string | null => session.getAccessToken();
