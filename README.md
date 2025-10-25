# Cloud Todo

Cloud Todo is a sample full-stack application that demonstrates how to combine a React frontend, an Azure Functions backend, and Azure Table Storage. The project stores simple todo items and shows how to provision and deploy the supporting Azure resources with infrastructure-as-code.

## Architecture

### Frontend
- React + TypeScript single-page application scaffolded with Vite.
- UI components built with Material UI (MUI).
- Communicates with the backend via REST endpoints exposed by Azure Functions.
- Reads the `VITE_FUNCTIONS_BASE_URL` environment variable at build/runtime to locate the API.

### Backend
- Azure Functions (Python) app that exposes a HTTP-trigger function with two req methods:
  - POST `/tasks` inserts todo items into Azure Table Storage.
  - GET (`/tasks`) retrieves todo items by partition key.
- Storage access is centralized in `backend/shared/table.py`, which expects:
  - `AZURE_TABLES_CONNECTION_STRING` – Table Storage connection string.
  - `TASKS_TABLE_NAME` – Table name to create/use.
- Designed to run locally with the Azure Functions Core Tools or in Azure on the Linux consumption plan.

### Infrastructure
- [`infrastructure/main.bicep`](infrastructure/main.bicep) provisions:
  - Storage account (Table Storage), Application Insights, and a consumption-based Function App.
  - Linux App Service plan and Web App to host the React frontend.
- Parameters allow per-environment customization for resource names, SKUs, runtime stacks, and table names.
- Deployment outputs include the Function App URL, Web App URL, and storage connection string for downstream configuration.

## Prerequisites
- Node.js 20 LTS or later and npm (required by Vite and the App Service Node runtime stack).
- Python 3.11 (matches the default `python|3.11` runtime configured for the Function App).
- [Azure CLI](https://learn.microsoft.com/cli/azure/) 2.72.0. NOTE: 2.73.0 exposes some errors when deploying. [Issue](https://github.com/Azure/azure-cli/issues/31581)
- [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local) v4.
- [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite) (Docker image or npm package) **or** an Azure Storage account with Table Storage enabled.
- Optional: [Azure Static Web Apps CLI](https://learn.microsoft.com/azure/static-web-apps/cli) or deployment tooling if you plan to automate frontend deployments.

## Local Development

### 1. Clone the repository
```bash
git clone https://github.com/<your-org>/cloud-todo.git
cd cloud-todo
```

### 2. Start Table Storage locally (choose one)
- **Azurite Docker container. NOT TESTED**
  ```bash
  docker run --name azurite -p 10000:10000 -p 10001:10001 -p 10002:10002 mcr.microsoft.com/azure-storage/azurite azurite --tableHost 0.0.0.0 --blobHost 0.0.0.0 --queueHost 0.0.0.0
  ```
  Use the connection string:
  `UseDevelopmentStorage=true`

- **Azurite npm package**
  ```bash
  npx azurite --location ./data --debug ./debug.log --tableHost 0.0.0.0
  ```

- **Azure Storage account**
  Use the real connection string from the Azure portal if you want to test against cloud resources.

### 3. Backend (Azure Functions)
1. Create and activate a virtual environment, then install dependencies:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate  # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Copy the sample settings file and provide your storage values:
   ```bash
   cp local.settings.json.example local.settings.json
   ```
   Update `local.settings.json`:
   - `AZURE_TABLES_CONNECTION_STRING` – connection string from Azurite or Azure Storage.
   - `TASKS_TABLE_NAME` – table to store todos (e.g., `Tasks`).
3. Start the Functions host:
   ```bash
   func start
   ```
   The HTTP endpoints will be available at `http://localhost:7071/api/tasks`.

### 4. Frontend (React)
1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Create `.env` based on `.env.example` (if present) or define `VITE_FUNCTIONS_BASE_URL` manually:
   ```bash
   cp .env.example .env
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   Vite serves the SPA on `http://localhost:5173` by default. API requests proxy to the Functions host URL you configured.

## Deploying to Azure

### 1. Provision infrastructure with Bicep
```bash
# Log in and select your subscription
az login
az account set --subscription <subscription-id>

# Deploy the template to an existing resource group
az deployment group create \
  --resource-group <resource-group-name> \
  --template-file infrastructure/main.bicep \
  --parameters @infrastructure/parameters/dev.parameters.json
```
> **Example:**
```bash
az deployment group create \
  --resource-group cldtododev-rg \
  --template-file infrastructure/main.bicep \
  --parameters @infrastructure/parameters/dev.parameters.json
```
Capture the deployment outputs (Function App name/URL, Web App name/URL, storage connection string):
```bash
az deployment group show \
  --resource-group <resource-group-name> \
  --name <deployment-name> \
  --query "properties.outputs"
```
> **Example:**

```bash
az deployment group show \
  --resource-group cldtododev-rg \
  --name main \
  --query "properties.outputs"
```

Replace `cldtododev-rg` and `main` with your actual deployment name if it differs.


### 2. Configure application settings
- **Function App** (`az functionapp config appsettings set` or Portal):
  - `AZURE_TABLES_CONNECTION_STRING` = storage connection string output.
  - `TASKS_TABLE_NAME` = table name used in deployment parameters (default `todos`).
  - Ensure `AzureWebJobsStorage` is populated (Bicep sets this automatically).

- **App Service (Web App)**:
  - `VITE_FUNCTIONS_BASE_URL` = `https://<function-app-name>.azurewebsites.net/api` (or a custom domain).
  - Optional: `SCM_DO_BUILD_DURING_DEPLOYMENT` = `true` if using App Service build automation.

### 3. Deploy application code
- **Backend**
  ```bash
  cd backend
  func azure functionapp publish <function-app-name>
  ```
  # Example: Publish to Azure Function App named `cldtododev-func`
  ```bash
  func azure functionapp publish cldtododev-func
  ```

  This packages the Functions project and publishes it to the provisioned Function App.

- **Frontend**
  ```bash
  cd frontend
  npm install
  npm run build
  az webapp deploy \
    --resource-group <resource-group-name> \
    --name <web-app-name> \
    --src-path dist
  ```
  If this does not work, compress the dist path, and deploy the zip.
  **Example**
    ```bash
  Compress-Archive -Path .\dist\* -DestinationPath dist.zip -Force
  ```
  
  Alternatively, configure your CI/CD pipeline to build the Vite project and deploy the `dist` artifacts.

## Known Limitations & Assumptions
- Authentication/authorization is not implemented; all endpoints are anonymous and should not be exposed publicly without additional protection.
- Todo items support creation and listing only—no update, delete, or completion workflows are provided.
- The infrastructure template defaults to the `Standard_LRS` storage SKU and consumption-tier Function App. Adjust SKUs to meet production requirements.
- Table Storage is used as a lightweight persistence layer; there is no migration or schema management beyond table creation.
- Client-side configuration expects a single Functions API endpoint; multi-environment routing must be handled externally (e.g., via separate deployments).
