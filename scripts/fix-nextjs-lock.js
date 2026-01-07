/**
 * Fix script to resolve Next.js dev server lock issues
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const lockPath = path.join(process.cwd(), '.next', 'dev', 'lock');

console.log('Starting Next.js lock fix...\n');

// Step 1: Find and kill process using port 3000
try {
  console.log('Checking for process using port 3000...');
  const portInfo = execSync(`netstat -ano | findstr :3000`, { encoding: 'utf8' });
  const pidMatch = portInfo.match(/\s+(\d+)\s*$/m);
  
  if (pidMatch) {
    const pid = pidMatch[1];
    console.log(`Found process ${pid} using port 3000`);
    console.log(`Attempting to kill process ${pid}...`);
    execSync(`taskkill /F /PID ${pid}`, { stdio: 'inherit' });
    console.log(`Process ${pid} killed successfully\n`);
  } else {
    console.log('No process found using port 3000\n');
  }
} catch (err) {
  if (err.message.includes('findstr')) {
    console.log('Port 3000 is not in use\n');
  } else {
    console.log(`Error: ${err.message}\n`);
  }
}

// Step 2: Remove lock file
try {
  if (fs.existsSync(lockPath)) {
    console.log(`Removing lock file: ${lockPath}`);
    fs.unlinkSync(lockPath);
    console.log('Lock file removed successfully\n');
  } else {
    console.log('Lock file does not exist\n');
  }
} catch (err) {
  console.error(`Error removing lock file: ${err.message}`);
  throw err;
}

// Step 3: Verify port 3000 is free
try {
  const portCheck = execSync(`netstat -ano | findstr :3000`, { encoding: 'utf8' });
  if (portCheck.trim()) {
    console.log('WARNING: Port 3000 is still in use:');
    console.log(portCheck.trim() + '\n');
  } else {
    console.log('Port 3000 is now free\n');
  }
} catch (err) {
  console.log('Port 3000 is free\n');
}

console.log('Fix complete! You can now restart the dev server with: npm run dev');

