import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import get_current_user
from db import SessionLocal, get_db
from models import Report, User
from pipeline import pipeline
from schemas import ReportCreate, ReportDetail, ReportSummary

router = APIRouter(prefix="/reports", tags=["reports"])


def run_research(report_id: uuid.UUID) -> None:
    """Run the pipeline and write the result back.

    Opens its own session — the request's session is closed by the time this
    runs. The whole body is wrapped: an unhandled exception in a background
    task is swallowed silently, which would leave the row stuck at 'running'
    forever with nothing in the logs.
    """
    db = SessionLocal()
    try:
        report = db.get(Report, report_id)
        if report is None:
            return

        report.status = "running"
        db.commit()

        try:
            report.content_md = pipeline.invoke({"topic": report.topic})
            report.status = "done"
        except Exception as e:
            report.status = "failed"
            report.error = str(e)[:2000]

        report.completed_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()


@router.post("", response_model=ReportSummary, status_code=202)
def create_report(
    req: ReportCreate,
    background: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Queue a research job. Returns immediately — the work happens after."""
    report = Report(user_id=user.id, topic=req.topic.strip(), status="pending")
    db.add(report)
    db.commit()

    background.add_task(run_research, report.id)
    return report


@router.get("", response_model=list[ReportSummary])
def list_reports(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Report)
        .filter(Report.user_id == user.id)
        .order_by(Report.created_at.desc())
        .all()
    )


@router.get("/{report_id}", response_model=ReportDetail)
def get_report(
    report_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Ownership is enforced in the WHERE clause, not by an `if` afterwards —
    # the query itself is the guard, so there is no path that leaks a report.
    report = (
        db.query(Report)
        .filter(Report.id == report_id, Report.user_id == user.id)
        .first()
    )
    if not report:
        # 404 rather than 403: a 403 would confirm the report exists.
        raise HTTPException(status_code=404, detail="Report not found")

    return report


@router.delete("/{report_id}", status_code=204)
def delete_report(
    report_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(Report)
        .filter(Report.id == report_id, Report.user_id == user.id)
        .delete()
    )
    db.commit()

    if not deleted:
        raise HTTPException(status_code=404, detail="Report not found")
