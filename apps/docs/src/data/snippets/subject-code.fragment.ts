import { defineSubjectRequests } from '@tupik/openapi';

app.register(
  defineSubjectRequests({
    export: (subjectId) => db.exportUser(subjectId), // GET /privacy/export
    erase: (subjectId) => db.eraseUser(subjectId), // DELETE /privacy/data (202)
  }),
);
