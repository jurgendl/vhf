Import-Module ImportExcel

Import-Excel "$PSScriptRoot\valheim-food.xlsx" |
    ConvertTo-Csv -NoTypeInformation |
    Set-Content "$PSScriptRoot\valheim-food.csv" -Encoding UTF8

Write-Host "CSV exported successfully!"