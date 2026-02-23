$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
Set-Location "C:\Users\jevau_gsp3lw9\Downloads\coursecompassstudy\coursecompass"
npm install openai cheerio 2>&1
Write-Output "DEPS_INSTALLED"
