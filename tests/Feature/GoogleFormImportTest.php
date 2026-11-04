<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->teacher = User::factory()->create();

    $loadData = [null, ['Description', [[111, 'Question 1', null, 2, [[222, [['Yes'], ['No']], 1]]]]], null, 'Form title'];
    Http::fake(['docs.google.com/*' => Http::response(
        '<html><script>var FB_PUBLIC_LOAD_DATA_ = '.json_encode($loadData).';</script></html>'
    )]);
});

test('a shared form imports from its link', function (string $link) {
    $this->actingAs($this->teacher)
        ->getJson('/google/form/import?url='.urlencode($link))
        ->assertOk()
        ->assertJsonPath('questions.0.title', 'Question 1')
        ->assertJsonPath('questions.0.options', ['Yes', 'No']);
})->with([
    'responder link' => 'https://docs.google.com/forms/d/e/1FAIpQLSdAbCdEfGhIjKlMnOp/viewform',
    'edit link' => 'https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOpQrStUv/edit',
]);

test('an invalid link is rejected', function () {
    $this->actingAs($this->teacher)
        ->getJson('/google/form/import?url=not-a-form')
        ->assertStatus(422);
});

test('a form that cannot be opened reports an error', function () {
    Http::swap(new \Illuminate\Http\Client\Factory);
    Http::fake(['docs.google.com/*' => Http::response('', 404)]);

    $this->actingAs($this->teacher)
        ->getJson('/google/form/import?url='.urlencode('https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOpQrStUv/edit'))
        ->assertStatus(400)
        ->assertJsonStructure(['error']);
});

test('guests cannot import', function () {
    $this->getJson('/google/form/import?url=x')->assertUnauthorized();
});

test('the Google account connection routes are gone', function (string $method, string $uri) {
    $this->actingAs($this->teacher)->json($method, $uri)->assertNotFound();
})->with([
    ['GET', '/google/auth'],
    ['GET', '/google/callback'],
    ['GET', '/google/session'],
    ['POST', '/google/config'],
    ['POST', '/google/logout'],
]);
