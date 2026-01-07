/**
 * Diagnostic script to check Next.js dev server lock issues
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const lockPath = path.join(process.cwd(), '.next', 'dev', 'lock');

console.log('Starting Next.js lock diagnosis...\n');

// Check if lock file exists
try {
  const lockExists = fs.existsSync(lockPath);
  console.log(`Lock file exists: ${lockExists}`);
  console.log(`Lock file path: ${lockPath}\n`);
  
  if (lockExists) {
    const lockStats = fs.statSync(lockPath);
    console.log('Lock file stats:');
    console.log(`  Size: ${lockStats.size} bytes`);
    console.log(`  Created: ${lockStats.birthtime}`);
    console.log(`  Modified: ${lockStats.mtime}\n`);
    
    try {
      const lockContent = fs.readFileSync(lockPath, 'utf8');
      console.log(`Lock file content: "${lockContent}"\n`);
    } catch (err) {
      console.log(`Failed to read lock file: ${err.message}\n`);
    }
  }
} catch (err) {
  console.error(`Error checking lock file: ${err.message}\n`);
}

// Check process 17300
try {
  const processInfo = execSync(`tasklist /FI "PID eq 17300" /FO CSV /NH`, { encoding: 'utf8' });
  console.log('Process 17300 check:');
  
  if (processInfo.trim() && !processInfo.includes('INFO: No tasks')) {
    const parts = processInfo.split(',');
    console.log(`  PID: ${parts[1]?.replace(/"/g, '')}`);
    console.log(`  Name: ${parts[0]?.replace(/"/g, '')}`);
    console.log(`  Memory: ${parts[4]?.replace(/"/g, '')}\n`);
  } else {
    console.log('  Process 17300 not found\n');
  }
} catch (err) {
  console.log(`Error checking process 17300: ${err.message}\n`);
}

// Check for any node processes
try {
  const nodeProcesses = execSync(`tasklist /FI "IMAGENAME eq node.exe" /FO CSV`, { encoding: 'utf8' });
  const lines = nodeProcesses.split('\n').filter(l => l.trim() && !l.includes('INFO:'));
  console.log(`Found ${lines.length - 1} Node.js processes\n`);
} catch (err) {
  console.log(`Error checking node processes: ${err.message}\n`);
}

// Check port 3000 usage
try {
  const port3000 = execSync(`netstat -ano | findstr :3000`, { encoding: 'utf8' });
  console.log('Port 3000 usage:');
  console.log(port3000.trim() + '\n');
} catch (err) {
  console.log('Port 3000 not in use\n');
}

// Check port 3001 usage
try {
  const port3001 = execSync(`netstat -ano | findstr :3001`, { encoding: 'utf8' });
  console.log('Port 3001 usage:');
  console.log(port3001.trim() + '\n');
} catch (err) {
  console.log('Port 3001 not in use\n');
}

console.log('Diagnosis complete.');

