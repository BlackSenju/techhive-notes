param(
    [Parameter(Mandatory=$true)]
    [string]$Step,
    [string]$Extra = ""
)

$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
Set-Location "C:\Users\jevau_gsp3lw9\Downloads\coursecompassstudy\coursecompass"

switch ($Step) {
    "whoami" {
        npx wrangler whoami
    }
    "login" {
        npx wrangler login
    }
    "d1-create" {
        npx wrangler d1 create techhive-notes-db
    }
    "d1-migrate" {
        npx wrangler d1 migrations apply techhive-notes-db --remote
    }
    "d1-list" {
        npx wrangler d1 migrations list techhive-notes-db --remote
    }
    "d1-exec" {
        npx wrangler d1 execute techhive-notes-db --remote --command $Extra
    }
    "r2-create" {
        npx wrangler r2 bucket create techhive-notes-uploads
    }
    "secret-pipe" {
        # Pipe secret value from stdin
        $Extra | npx wrangler secret put OPENAI_API_KEY
    }
    "secret" {
        npx wrangler secret put OPENAI_API_KEY
    }
    "deploy" {
        npm run deploy
    }
    "wrangler-deploy" {
        # Skip opennextjs build step (already done), just deploy with wrangler
        npx wrangler deploy
    }
    "tail" {
        npx wrangler tail
    }
    default {
        Write-Host "Unknown step: $Step"
        Write-Host "Available: whoami, login, d1-create, d1-migrate, d1-list, d1-exec, r2-create, secret, secret-pipe, deploy, tail"
    }
}
