import json
import logging
from datetime import datetime, timezone
from uuid import uuid4

import azure.functions as func
from azure.core.exceptions import AzureError

from shared.table import get_table_client, map_table_error

PARTITION_KEY = "TASKS"


_CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
}


def _corsify_response(resp: func.HttpResponse) -> func.HttpResponse:
    for header_name, header_value in _CORS_HEADERS.items():
        resp.headers[header_name] = header_value

    return resp


def _parse_request(req: func.HttpRequest) -> dict:
    try:
        payload = req.get_json()
    except ValueError:
        body = req.get_body()
        if not body:
            raise ValueError("Request body is empty.")
        try:
            payload = json.loads(body.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError) as exc:
            raise ValueError("Request body must be valid JSON.") from exc

    if not isinstance(payload, dict):
        raise ValueError("Request body must be a JSON object.")

    title = payload.get("title")
    if not title or not isinstance(title, str):
        raise ValueError("Field 'title' is required and must be a non-empty string.")

    return {"title": title.strip()}


def _handle_get(req: func.HttpRequest) -> func.HttpResponse:
    try:
        print("get_table_client")
        table_client = get_table_client()
        print("table_client" + str(table_client))
        entities = table_client.list_entities()
        tasks = []
        for entity in entities:
            if entity.get("PartitionKey") != PARTITION_KEY:
                continue
            tasks.append(
                {
                    "id": entity.get("RowKey"),
                    "title": entity.get("title"),
                    "createdAt": entity.get("createdAt"),
                }
            )
    except (AzureError, Exception) as exc:  # pragma: no cover - requires Azure Table service
        logging.exception("Failed to list tasks from table storage")
        status_code, message = map_table_error(exc)

        resp = func.HttpResponse(
            body=json.dumps({"error": message}),
            status_code=status_code,
            mimetype="application/json",
        )

        return _corsify_response(resp)

    resp = func.HttpResponse(
        body=json.dumps({"tasks": tasks}),
        status_code=200,
        mimetype="application/json",
    )

    return _corsify_response(resp)


def _handle_post(req: func.HttpRequest) -> func.HttpResponse:
    try:
        task_data = _parse_request(req)
    except ValueError as exc:
        resp = func.HttpResponse(
            body=json.dumps({"error": str(exc)}),
            status_code=400,
            mimetype="application/json",
        )

        return _corsify_response(resp)

    table_client = None
    try:
        table_client = get_table_client()
        created_at = datetime.now(timezone.utc).isoformat()
        entity = {
            "PartitionKey": PARTITION_KEY,
            "RowKey": str(uuid4()),
            "title": task_data["title"],
            "createdAt": created_at,
        }
        table_client.create_entity(entity)
    except (AzureError, Exception) as exc:  # pragma: no cover - requires Azure Table service
        logging.exception("Failed to insert task into table storage")
        status_code, message = map_table_error(exc)

        resp = func.HttpResponse(
            body=json.dumps({"error": message}),
            status_code=status_code,
            mimetype="application/json",
        )

        return _corsify_response(resp)

    resp = func.HttpResponse(
        body=json.dumps({"id": entity["RowKey"], "title": entity["title"], "createdAt": entity["createdAt"]}),
        status_code=201,
        mimetype="application/json",
    )

    return _corsify_response(resp)


def main(req: func.HttpRequest) -> func.HttpResponse:
    if req.method == "OPTIONS":
        # Preflight request
        resp = func.HttpResponse(status_code=204)

        return _corsify_response(resp)

    if req.method == "GET":
        return _handle_get(req)
    elif req.method == "POST":
        return _handle_post(req)
    else:
        resp = func.HttpResponse(
            body=json.dumps({"error": "Method not allowed."}),
            status_code=405,
            mimetype="application/json",
        )

        return _corsify_response(resp)

