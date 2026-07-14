import type { N8nExecution } from "./n8n-types";

// The sample execution log provided by the user. Used as the default content.
export const SAMPLE_LOG: N8nExecution[] = [
  {
    "id": "695597",
    "finished": true,
    "mode": "webhook",
    "retryOf": null,
    "retrySuccessId": null,
    "status": "success",
    "createdAt": "2026-06-26T16:50:43.169Z",
    "startedAt": "2026-06-26T16:50:43.174Z",
    "stoppedAt": "2026-06-26T16:50:43.191Z",
    "deletedAt": null,
    "workflowId": "RIth3c5RurZMADYT",
    "waitTill": null,
    "storedAt": "db",
    "tracingContext": null,
    "deduplicationKey": null,
    "data": {
      "version": 1,
      "startData": {},
      "resultData": {
        "runData": {
          "Webhook": [
            {
              "startTime": 1782492643190,
              "executionIndex": 0,
              "source": [],
              "hints": [],
              "executionTime": 0,
              "executionStatus": "success",
              "data": {
                "main": [
                  [
                    {
                      "json": {
                        "headers": {
                          "host": "n8n.srv1010832.hstgr.cloud",
                          "user-agent": "Better Stack Better Uptime Bot Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
                          "accept": "*/*",
                          "accept-encoding": "gzip",
                          "x-forwarded-for": "5.223.60.188",
                          "x-forwarded-host": "n8n.srv1010832.hstgr.cloud",
                          "x-forwarded-port": "443",
                          "x-forwarded-proto": "https",
                          "x-forwarded-server": "ec900199f897",
                          "x-real-ip": "5.223.60.188"
                        },
                        "params": {},
                        "query": {},
                        "body": {},
                        "webhookUrl": "https://n8n.srv1010832.hstgr.cloud/webhook/ping",
                        "executionMode": "production"
                      },
                      "pairedItem": {
                        "item": 0
                      }
                    }
                  ]
                ]
              }
            }
          ],
          "Respond to Webhook": [
            {
              "startTime": 1782492643190,
              "executionIndex": 1,
              "source": [
                {
                  "previousNode": "Webhook",
                  "previousNodeOutput": 0,
                  "previousNodeRun": 0
                }
              ],
              "hints": [],
              "executionTime": 1,
              "executionStatus": "success",
              "data": {
                "main": [
                  [
                    {
                      "json": {
                        "headers": {
                          "host": "n8n.srv1010832.hstgr.cloud",
                          "user-agent": "Better Stack Better Uptime Bot Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
                          "accept": "*/*",
                          "accept-encoding": "gzip",
                          "x-forwarded-for": "5.223.60.188",
                          "x-forwarded-host": "n8n.srv1010832.hstgr.cloud",
                          "x-forwarded-port": "443",
                          "x-forwarded-proto": "https",
                          "x-forwarded-server": "ec900199f897",
                          "x-real-ip": "5.223.60.188"
                        },
                        "params": {},
                        "query": {},
                        "body": {},
                        "webhookUrl": "https://n8n.srv1010832.hstgr.cloud/webhook/ping",
                        "executionMode": "production"
                      },
                      "pairedItem": {
                        "item": 0
                      }
                    }
                  ]
                ]
              }
            }
          ]
        },
        "lastNodeExecuted": "Respond to Webhook"
      },
      "executionData": {
        "contextData": {},
        "nodeExecutionStack": [],
        "metadata": {},
        "waitingExecution": {},
        "waitingExecutionSource": {},
        "runtimeData": {
          "version": 1,
          "establishedAt": 1782492643169,
          "source": "webhook",
          "triggerNode": {
            "name": "Webhook",
            "type": "n8n-nodes-base.webhook"
          },
          "redaction": {
            "version": 1,
            "policy": "none"
          }
        }
      },
      "resumeToken": "8a7765c9d205cf128b910348f2dacef80ffd82ed8926723e7fdd340047b0e377"
    },
    "workflowData": {
      "id": "RIth3c5RurZMADYT",
      "name": "n8n downtime alert",
      "active": true,
      "activeVersionId": "9fc9a95d-4165-42f1-afeb-ce65cd3c8c07",
      "isArchived": false,
      "createdAt": "2026-05-16T15:17:59.762Z",
      "updatedAt": "2026-05-16T17:18:18.938Z",
      "nodes": [
        {
          "parameters": {
            "multipleMethods": false,
            "httpMethod": "GET",
            "path": "ping",
            "authentication": "none",
            "responseMode": "responseNode",
            "webhookNotice": "",
            "options": {}
          },
          "type": "n8n-nodes-base.webhook",
          "typeVersion": 2.1,
          "position": [
            0,
            0
          ],
          "id": "780b24a4-ed2f-4c3c-8f9b-31240fa9d036",
          "name": "Webhook",
          "webhookId": "433702fa-37d6-4d6c-a8fb-48752e9daf10"
        },
        {
          "parameters": {
            "enableResponseOutput": false,
            "generalNotice": "",
            "respondWith": "text",
            "webhookNotice": "",
            "responseBody": "{\"status\": \"alive\"}",
            "contentTypeNotice": "",
            "options": {}
          },
          "type": "n8n-nodes-base.respondToWebhook",
          "typeVersion": 1.5,
          "position": [
            208,
            0
          ],
          "id": "92d1ea5a-b6c4-4cce-b870-14331a76ae3a",
          "name": "Respond to Webhook"
        }
      ],
      "connections": {
        "Webhook": {
          "main": [
            [
              {
                "node": "Respond to Webhook",
                "type": "main",
                "index": 0
              }
            ]
          ]
        }
      },
      "settings": {
        "executionOrder": "v1",
        "binaryMode": "separate"
      },
      "staticData": {},
      "pinData": {}
    },
    "workflowVersionId": "9fc9a95d-4165-42f1-afeb-ce65cd3c8c07",
    "customData": {}
  }
] as unknown as N8nExecution[];

export const SAMPLE_LOG_RAW = JSON.stringify(SAMPLE_LOG, null, 2);
