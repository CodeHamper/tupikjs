-- Each patient belongs to a workspace and to the doctor who created it (the BOLA owner).
CREATE TABLE patients (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  doctor_id TEXT NOT NULL REFERENCES users (id),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  diagnosis TEXT NOT NULL
);

CREATE INDEX patients_workspace_doctor ON patients (workspace_id, doctor_id);
