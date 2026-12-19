import { LEGAL_CONTEXTS } from './legalContexts.constants.js';
import { LEGAL_DOCUMENT_TYPES } from './legalDocumentTypes.constants.js';

export const REQUIRED_LEGAL_DOCUMENTS = Object.freeze({
    [LEGAL_CONTEXTS.REGISTRATION]: Object.freeze([
        LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
    ]),
    [LEGAL_CONTEXTS.ACCOUNT_ACCESS]: Object.freeze([]),
    [LEGAL_CONTEXTS.COURSE_PURCHASE]: Object.freeze([]),
    [LEGAL_CONTEXTS.SUBSCRIPTION]: Object.freeze([]),
    [LEGAL_CONTEXTS.COMMUNITY]: Object.freeze([]),
    [LEGAL_CONTEXTS.LIVE_CLASS]: Object.freeze([]),
    [LEGAL_CONTEXTS.CONTENT_DOWNLOAD]: Object.freeze([]),
    [LEGAL_CONTEXTS.INSTRUCTOR_REGISTRATION]: Object.freeze([])
});