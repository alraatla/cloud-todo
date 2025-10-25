import json
import logging

import azure.functions as func
from azure.core.exceptions import AzureError

from shared.table import get_table_client, map_table_error

PARTITION_KEY = "TASKS"


def main(req: func.HttpRequest) -> func.HttpResponse:
    if req.method != "GET":
        return func.HttpResponse(
            body=json.dumps({"error": "Method not allowed."}),
            status_code=405,
            mimetype="application/json",
        )

    try:
        table_client = get_table_client()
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
        return func.HttpResponse(
            body=json.dumps({"error": message}),
            status_code=status_code,
            mimetype="application/json",
        )

    return func.HttpResponse(
        body=json.dumps({"tasks": tasks}),
        status_code=200,
        mimetype="application/json",
    )
