import os
from typing import Optional, Tuple

from azure.core.exceptions import AzureError, ResourceNotFoundError
from azure.data.tables import TableServiceClient

ENV_CONNECTION_STRING = "AZURE_TABLES_CONNECTION_STRING"
ENV_TABLE_NAME = "TASKS_TABLE_NAME"


class TableConfigurationError(RuntimeError):
    """Raised when the storage configuration is missing or invalid."""


def get_table_client(table_name: Optional[str] = None):
    """Return a TableClient for the configured table.

    Ensures the table exists, creating it if necessary.
    """

    connection_string = os.environ.get(ENV_CONNECTION_STRING)
    if not connection_string:
        raise TableConfigurationError(
            f"Environment variable '{ENV_CONNECTION_STRING}' is not set."
        )

    resolved_table_name = table_name or os.environ.get(ENV_TABLE_NAME)
    if not resolved_table_name:
        raise TableConfigurationError(
            f"Environment variable '{ENV_TABLE_NAME}' is not set."
        )

    try:
        service_client = TableServiceClient.from_connection_string(connection_string)
        table_client = service_client.get_table_client(resolved_table_name)
        table_client.create_table_if_not_exists()
        return table_client
    except AzureError as exc:  # pragma: no cover - network operations
        raise RuntimeError("Failed to connect to Azure Table Storage") from exc


def map_table_error(exc: Exception) -> Tuple[int, str]:
    """Return an HTTP status code and message for known table errors."""

    if isinstance(exc, TableConfigurationError):
        return 500, str(exc)

    if isinstance(exc, ResourceNotFoundError):  # pragma: no cover - network operations
        return 404, "Requested table or entity was not found."

    if isinstance(exc, RuntimeError):
        return 500, str(exc)

    return 500, "An unexpected error occurred while accessing storage."
