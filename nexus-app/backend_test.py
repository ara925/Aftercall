#!/usr/bin/env python3
"""
Backend API Testing for Nexus App
Tests all available API endpoints for functionality and error handling
"""

import requests
import sys
import json
from datetime import datetime

class NexusAPITester:
    def __init__(self, base_url="http://localhost:3001"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.session = requests.Session()

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {method} {url}")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                except:
                    print(f"   Response: {response.text[:200]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")

            return success, response

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, None

    def test_health_endpoint(self):
        """Test the health check endpoint"""
        success, response = self.run_test(
            "Health Check",
            "GET",
            "api/health",
            200
        )
        if success and response:
            data = response.json()
            if data.get('status') == 'ok' and data.get('service') == 'nexus-oauth-backend':
                print("   ✅ Health check response format is correct")
                return True
            else:
                print("   ❌ Health check response format is incorrect")
        return False

    def test_google_oauth_endpoints(self):
        """Test Google OAuth related endpoints"""
        # Test OAuth URL endpoint
        success, _ = self.run_test(
            "Google OAuth URL",
            "GET",
            "api/auth/google/url",
            200
        )
        
        # Test token exchange with invalid code (should return 400)
        success, _ = self.run_test(
            "Google OAuth Token Exchange (Invalid Code)",
            "POST",
            "api/auth/google/token",
            400,
            data={"code": "invalid_code_12345"}
        )
        
        # Test token exchange without code (should return 400)
        success, _ = self.run_test(
            "Google OAuth Token Exchange (No Code)",
            "POST",
            "api/auth/google/token",
            400,
            data={}
        )
        
        return success

    def test_public_meeting_endpoints(self):
        """Test public meeting endpoints"""
        # Test with invalid token (should return 404)
        success, _ = self.run_test(
            "Public Meeting (Invalid Token)",
            "GET",
            "api/public/meeting/invalid_token_12345",
            404
        )
        
        # Test transcript endpoint with invalid token (should return 404)
        success, _ = self.run_test(
            "Public Meeting Transcript (Invalid Token)",
            "GET",
            "api/public/meeting/invalid_token_12345/transcript",
            404
        )
        
        return success

    def test_admin_endpoints(self):
        """Test admin analytics endpoints"""
        success, _ = self.run_test(
            "Admin Analytics Access",
            "GET",
            "api/admin/analytics/access",
            200
        )
        
        return success

    def test_404_endpoints(self):
        """Test non-existent endpoints return 404"""
        success, _ = self.run_test(
            "Non-existent Endpoint",
            "GET",
            "api/nonexistent/endpoint",
            404
        )
        
        return success

    def test_error_handling(self):
        """Test various error scenarios"""
        # Test malformed JSON
        print(f"\n🔍 Testing Malformed JSON...")
        url = f"{self.base_url}/api/auth/google/token"
        try:
            response = requests.post(url, data="invalid json", headers={'Content-Type': 'application/json'})
            if response.status_code == 400:
                print("✅ Malformed JSON handled correctly")
                self.tests_passed += 1
            else:
                print(f"❌ Malformed JSON not handled correctly: {response.status_code}")
            self.tests_run += 1
        except Exception as e:
            print(f"❌ Error testing malformed JSON: {e}")
            self.tests_run += 1

def main():
    """Main test runner"""
    print("🚀 Starting Nexus Backend API Tests")
    print("=" * 50)
    
    tester = NexusAPITester()
    
    # Run all tests
    print("\n📋 Running Core API Tests...")
    tester.test_health_endpoint()
    
    print("\n🔐 Running OAuth Tests...")
    tester.test_google_oauth_endpoints()
    
    print("\n🌐 Running Public Meeting Tests...")
    tester.test_public_meeting_endpoints()
    
    print("\n👨‍💼 Running Admin Tests...")
    tester.test_admin_endpoints()
    
    print("\n🚫 Running 404 Tests...")
    tester.test_404_endpoints()
    
    print("\n⚠️ Running Error Handling Tests...")
    tester.test_error_handling()
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"❌ {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())