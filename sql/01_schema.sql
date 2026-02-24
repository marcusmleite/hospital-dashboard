-- 01_schema.sql
-- Banco: Azure SQL Database


-- Visão diária para série temporal (atendimentos e internações)
CREATE TABLE dbo.Units (
  UnitId INT IDENTITY(1,1) PRIMARY KEY,
  Name NVARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE dbo.Patients (
  PatientId INT IDENTITY(1,1) PRIMARY KEY,
  ExternalCode NVARCHAR(32) NOT NULL UNIQUE, -- pseudônimo (não PII)
  BirthYear INT NULL,
  Sex CHAR(1) NULL CHECK (Sex IN ('M','F'))
);

CREATE TABLE dbo.Visits (
  VisitId BIGINT IDENTITY(1,1) PRIMARY KEY,
  UnitId INT NOT NULL,
  PatientId INT NOT NULL,
  VisitType NVARCHAR(30) NOT NULL, -- Consulta/Emergência/Exame/Internação
  Priority NVARCHAR(10) NOT NULL,  -- Baixa/Média/Alta/Crítica
  Status NVARCHAR(20) NOT NULL,    -- Aguardando/Em atendimento/Concluído/Transferido
  TriageWaitMinutes INT NOT NULL,  -- tempo até triagem
  LabWaitMinutes INT NOT NULL,     -- tempo até exames
  CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_Visits_Units FOREIGN KEY (UnitId) REFERENCES dbo.Units(UnitId),
  CONSTRAINT FK_Visits_Patients FOREIGN KEY (PatientId) REFERENCES dbo.Patients(PatientId)
);

CREATE TABLE dbo.Admissions (
  AdmissionId BIGINT IDENTITY(1,1) PRIMARY KEY,
  UnitId INT NOT NULL,
  PatientId INT NOT NULL,
  AdmittedAt DATETIME2 NOT NULL,
  DischargedAt DATETIME2 NULL,
  ReadmittedWithin30Days BIT NOT NULL DEFAULT 0,
  CONSTRAINT FK_Admissions_Units FOREIGN KEY (UnitId) REFERENCES dbo.Units(UnitId),
  CONSTRAINT FK_Admissions_Patients FOREIGN KEY (PatientId) REFERENCES dbo.Patients(PatientId)
);

