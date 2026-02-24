-- 02_seed.sql

-- Units
INSERT INTO dbo.Units(Name)
VALUES ('Geral'), ('Pronto Socorro'), ('UTI'), ('Enfermaria');

-- Patients (pseudônimos)
DECLARE @i INT = 1;
WHILE @i <= 200
BEGIN
  INSERT INTO dbo.Patients(ExternalCode, BirthYear, Sex)
  VALUES (
    CONCAT('P-', RIGHT(CONCAT('0000', @i), 4)),
    1940 + (ABS(CHECKSUM(NEWID())) % 70),
    CASE WHEN (ABS(CHECKSUM(NEWID())) % 2)=0 THEN 'M' ELSE 'F' END
  );
  SET @i += 1;
END;

-- Helper: pegar UnitIds
DECLARE @UnitGeral INT = (SELECT UnitId FROM dbo.Units WHERE Name='Geral');
DECLARE @UnitPS INT    = (SELECT UnitId FROM dbo.Units WHERE Name='Pronto Socorro');
DECLARE @UnitUTI INT   = (SELECT UnitId FROM dbo.Units WHERE Name='UTI');
DECLARE @UnitEnf INT   = (SELECT UnitId FROM dbo.Units WHERE Name='Enfermaria');

-- Visits nos últimos 30 dias
DECLARE @d INT = 0;
WHILE @d < 30
BEGIN
  DECLARE @day DATETIME2 = DATEADD(day, -@d, SYSUTCDATETIME());
  DECLARE @n INT = 120 + (ABS(CHECKSUM(NEWID())) % 180); -- 120..299 registros/dia

  DECLARE @j INT = 1;
  WHILE @j <= @n
  BEGIN
    DECLARE @pid INT = 1 + (ABS(CHECKSUM(NEWID())) % 200);

    -- distribuição de unidade
    DECLARE @unitPick INT = ABS(CHECKSUM(NEWID())) % 100;
    DECLARE @unitId INT =
      CASE
        WHEN @unitPick < 35 THEN @UnitPS
        WHEN @unitPick < 50 THEN @UnitUTI
        WHEN @unitPick < 75 THEN @UnitEnf
        ELSE @UnitGeral
      END;

    -- tipo
    DECLARE @typePick INT = ABS(CHECKSUM(NEWID())) % 100;
    DECLARE @visitType NVARCHAR(30) =
      CASE
        WHEN @typePick < 40 THEN 'Emergência'
        WHEN @typePick < 65 THEN 'Consulta'
        WHEN @typePick < 85 THEN 'Exame'
        ELSE 'Internação'
      END;

    -- prioridade
    DECLARE @prioPick INT = ABS(CHECKSUM(NEWID())) % 100;
    DECLARE @prio NVARCHAR(10) =
      CASE
        WHEN @prioPick < 45 THEN 'Baixa'
        WHEN @prioPick < 75 THEN 'Média'
        WHEN @prioPick < 92 THEN 'Alta'
        ELSE 'Crítica'
      END;

    -- status
    DECLARE @stPick INT = ABS(CHECKSUM(NEWID())) % 100;
    DECLARE @st NVARCHAR(20) =
      CASE
        WHEN @stPick < 15 THEN 'Aguardando'
        WHEN @stPick < 45 THEN 'Em atendimento'
        WHEN @stPick < 92 THEN 'Concluído'
        ELSE 'Transferido'
      END;

    DECLARE @triage INT = 5 + (ABS(CHECKSUM(NEWID())) % 80); -- 5..84
    DECLARE @lab INT    = 10 + (ABS(CHECKSUM(NEWID())) % 120); -- 10..129

    INSERT INTO dbo.Visits(UnitId, PatientId, VisitType, Priority, Status, TriageWaitMinutes, LabWaitMinutes, CreatedAt)
    VALUES (
      @unitId,
      @pid,
      @visitType,
      @prio,
      @st,
      @triage,
      @lab,
      DATEADD(minute, -(ABS(CHECKSUM(NEWID())) % 1440), @day)
    );

    SET @j += 1;
  END

  SET @d += 1;
END;

-- Admissions (para reinternação 30 dias)
-- Criamos algumas internações com readmission flag
INSERT INTO dbo.Admissions(UnitId, PatientId, AdmittedAt, DischargedAt, ReadmittedWithin30Days)
SELECT TOP (120)
  v.UnitId, v.PatientId,
  DATEADD(day, -(ABS(CHECKSUM(NEWID())) % 25), SYSUTCDATETIME()),
  DATEADD(day, -(ABS(CHECKSUM(NEWID())) % 5), SYSUTCDATETIME()),
  CASE WHEN (ABS(CHECKSUM(NEWID())) % 100) < 12 THEN 1 ELSE 0 END
FROM dbo.Visits v
ORDER BY NEWID();