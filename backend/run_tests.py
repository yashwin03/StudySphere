import os, subprocess, sys
# Ensure env vars for local testing
os.environ.setdefault('DATABASE_URL','sqlite:///studysphere.db')
os.environ.setdefault('JWT_SECRET','test-secret')
os.environ.setdefault('JWT_ALGORITHM','HS256')
os.environ.setdefault('JWT_EXPIRE_MINUTES','60')
# Run pytest
result = subprocess.run(['pytest','-q'], capture_output=True, text=True)
print('STDOUT:')
print(result.stdout)
print('STDERR:')
print(result.stderr)
print('Return code:', result.returncode)
