"""
StudySphere Registration & Auth Flow Automated Regression Test Suite
Validates:
1. Registration with valid payload -> 201 Created
2. Registration with duplicate email -> 400 Bad Request
3. Registration with invalid payload -> 422 Unprocessable Entity
4. Login with newly created user -> 200 OK + JWT access_token
5. Login with invalid password -> 401 Unauthorized
6. Profile retrieval with JWT -> 200 OK
"""

import os
import sys
import time
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.main import app

client = TestClient(app)

results = {
    "passed": [],
    "failed": []
}

def log_pass(name, detail=""):
    print(f"  [PASS] {name}" + (f" - {detail}" if detail else ""))
    results["passed"].append(name)

def log_fail(name, err):
    print(f"  [FAIL] {name}: {err}")
    results["failed"].append((name, str(err)))

def run_test(name, fn):
    try:
        fn()
        log_pass(name)
    except AssertionError as e:
        log_fail(name, f"AssertionError: {e}")
    except Exception as e:
        log_fail(name, f"{type(e).__name__}: {e}")

print("==================================================")
print("STUDYSPHERE REGISTRATION & AUTH REGRESSION SUITE")
print("==================================================")

ts = int(time.time() * 1000)
test_email = f"student_reg_{ts}@studysphere.dev"
test_password = "SecurePassword123!"
test_name = "Jane Doe"

def test_1_valid_registration():
    res = client.post("/api/v1/auth/register", json={
        "name": test_name,
        "email": test_email,
        "password": test_password
    })
    assert res.status_code == 201, f"Expected 201, got {res.status_code}: {res.text}"
    body = res.json()
    assert body.get("success") is True, "Expected success to be True"
    assert body.get("data", {}).get("email") == test_email, "Email mismatch"
    assert "id" in body.get("data", {}), "Missing user id in response"

run_test("Test 1: Valid User Registration Succeeds (201)", test_1_valid_registration)

def test_2_duplicate_email_rejected():
    res = client.post("/api/v1/auth/register", json={
        "name": "Duplicate User",
        "email": test_email,
        "password": test_password
    })
    assert res.status_code == 400, f"Expected 400 for duplicate, got {res.status_code}: {res.text}"
    body = res.json()
    assert "already registered" in body.get("detail", "").lower()

run_test("Test 2: Duplicate Email Returns Useful 400 Error", test_2_duplicate_email_rejected)

def test_3_invalid_input_rejected():
    # Invalid email format
    res = client.post("/api/v1/auth/register", json={
        "name": "Invalid Email",
        "email": "not-an-email",
        "password": "pass"
    })
    assert res.status_code == 422, f"Expected 422 for invalid email, got {res.status_code}"

run_test("Test 3: Invalid Input Handled Correctly (422)", test_3_invalid_input_rejected)

def test_4_login_new_user():
    res = client.post("/api/v1/auth/login", json={
        "email": test_email,
        "password": test_password
    })
    assert res.status_code == 200, f"Expected 200 login, got {res.status_code}: {res.text}"
    body = res.json()
    assert body.get("success") is True
    assert "access_token" in body.get("data", {})
    global token
    token = body["data"]["access_token"]

run_test("Test 4: Auto/Manual Login for New User Generates Token (200)", test_4_login_new_user)

def test_5_invalid_password_rejected():
    res = client.post("/api/v1/auth/login", json={
        "email": test_email,
        "password": "WrongPassword!"
    })
    assert res.status_code == 401, f"Expected 401, got {res.status_code}"

run_test("Test 5: Invalid Password Rejected Cleanly (401)", test_5_invalid_password_rejected)

def test_6_profile_authenticated():
    res = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    body = res.json()
    assert body.get("data", {}).get("email") == test_email

run_test("Test 6: Authenticated Profile Fetch Succeeded (200)", test_6_profile_authenticated)

print("\n==================================================")
print(f"REGISTRATION TEST RESULTS: {len(results['passed'])} PASSED, {len(results['failed'])} FAILED")
print("==================================================")

if __name__ == "__main__":
    if results["failed"]:
        for f in results["failed"]:
            print(f"  - {f[0]}: {f[1]}")
        sys.exit(1)
    else:
        print("All registration and auth tests passed!\n")
        sys.exit(0)
