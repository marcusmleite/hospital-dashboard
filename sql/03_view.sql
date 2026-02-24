
-- Visão diária para série temporal (atendimentos e internações)
CREATE OR ALTER VIEW dbo.vw_DailyStats AS
SELECT
  CAST(v.CreatedAt AS date) AS [Day],
  u.Name AS UnitName,
  COUNT(*) AS Visits,
  SUM(CASE WHEN v.VisitType = 'Internação' THEN 1 ELSE 0 END) AS AdmissionsFromVisits,
  AVG(CAST(v.TriageWaitMinutes AS float)) AS AvgTriageWait,
  AVG(CAST(v.LabWaitMinutes AS float)) AS AvgLabWait
FROM dbo.Visits v
JOIN dbo.Units u ON u.UnitId = v.UnitId
GROUP BY CAST(v.CreatedAt AS date), u.Name;

