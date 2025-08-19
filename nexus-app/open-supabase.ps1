# Open Supabase Dashboard for Nexus Project
# This script opens the Supabase dashboard directly to your project

Write-Host "🚀 Opening Supabase Dashboard for Nexus Project..." -ForegroundColor Green
Write-Host "Project ID: szimlcgilgqpqruobxix" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Navigate to SQL Editor" -ForegroundColor White
Write-Host "2. Copy contents from create-tables.sql" -ForegroundColor White
Write-Host "3. Paste and execute the SQL" -ForegroundColor White
Write-Host "4. Verify tables are created in Table Editor" -ForegroundColor White
Write-Host ""

# Open the Supabase dashboard
Start-Process "https://supabase.com/dashboard/project/szimlcgilgqpqruobxix"

Write-Host "✅ Supabase dashboard opened in your default browser!" -ForegroundColor Green
Write-Host "📖 See setup-database.md for detailed instructions" -ForegroundColor Cyan