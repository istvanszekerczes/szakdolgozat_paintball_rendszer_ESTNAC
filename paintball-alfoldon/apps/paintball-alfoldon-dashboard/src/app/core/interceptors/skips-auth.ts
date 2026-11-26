import { HttpContextToken } from '@angular/common/http';

/** A BackendCommunicator állítja be a login kérésnél, ami token nélkül megy ki. */
export const SKIPS_AUTH = new HttpContextToken<boolean>(() => false);
