<?php

namespace App\Http\Controllers;

use App\Models\Form;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;

class FormController extends Controller
{
    /** ------------------------------
     *  Helper: Login dev user
     * ------------------------------*/
    private function devLogin()
    {
        $user = User::find(1);
        Auth::login($user);
    }

    private function ensureUserIsOwner(Form $form) {
        if($form->owner_id != Auth::id()) abort(403, 'Unauthorized');
    }

    /** ------------------------------
     *  Helper: Load full form structure
     * ------------------------------*/
    private function loadForm(Form $form)
    {
        return $form->load([
            'owner:id,name',
            'questions' => function ($q) {
                $q->select('id', 'form_id', 'question_text as text', 'description', 'is_required as required', 'point', 'order')
                    ->orderBy('order')
                    ->with([
                        'choices:id,question_id,choice_text as text,is_correct'
                    ]);
            }
        ]);
    }

    /** ------------------------------
     *  SHOW FORM
     * ------------------------------*/
    public function show(Form $form)
    {
        $this->ensureUserIsOwner($form);
        return Inertia::render('forms/show', [
            'form' => $this->loadForm($form),
        ]);
    }

    /** ------------------------------
     *  CREATE PAGE
     * ------------------------------*/
    public function create()
    {
        return Inertia::render('forms/create');
    }

    /** ------------------------------
     *  STORE NEW FORM (CLEAN VERSION)
     * ------------------------------*/
    public function store(Request $request)
    {

        $validator = Validator::make($request->all(), [
            'title' => 'required|string',
            'description' => 'nullable|string',
            'questions' => 'required|array|min:1',
            'questions.*.id' => 'nullable|string|exists:questions,id',
            'questions.*.text' => 'required|string',
            'questions.*.description' => 'nullable|string',
            'questions.*.required' => 'required|boolean',
            'questions.*.point' => 'required|numeric|min:0.1',
            'questions.*.order' => 'required|integer|min:1',

            'questions.*.choices' => 'required|array|min:2',
            'questions.*.choices.*.id' => 'nullable|string|exists:question_choices,id',
            'questions.*.choices.*.text' => 'required|string',
            'questions.*.choices.*.is_correct' => 'required|boolean',
        ]);

        $validator->after(function ($validator) use ($request) {
            foreach ($request->questions as $i => $q) {

                $correctCount = collect($q['choices'])
                    ->where('is_correct', true)
                    ->count();

                if ($correctCount !== 1) {
                    $validator->errors()->add(
                        "questions.$i.choices",
                        "จำเป็นต้องเลือกตัวเลือกข้อที่ถูกต้อง"
                    );
                }
            }
        });

        $validated = $validator->validate();

        $form = Form::create([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'owner_id' => $request->user()->id,
        ]);

        $questionsData = array_map(function ($q, $i) {
            return [
                'question_text' => $q['text'],
                'description'   => $q['description'] ?? null,
                'is_required'   => $q['required'],
                'point'         => $q['point'],
                'order'         => $q['order'],
                'choices'       => $q['choices'],
            ];
        }, $validated['questions'], array_keys($validated['questions']));

        /** Insert questions + choices */
        foreach ($questionsData as $qData) {
            $question = $form->questions()->create([
                'question_text' => $qData['question_text'],
                'description'   => $qData['description'],
                'is_required'   => $qData['is_required'],
                'point'         => $qData['point'],
                'order'         => $qData['order'],
            ]);

            $question->choices()->createMany(
                array_map(fn ($c) => [
                    'choice_text' => $c['text'],
                    'is_correct'  => $c['is_correct'],
                ], $qData['choices'])
            );
        }

        return redirect()->route('forms.index')->with('success', 'สร้างสำเร็จ');
    }

    /** ------------------------------
     *  LIST FORMS
     * ------------------------------*/
    public function index(Request $request)
    {

        $search = $request->search;
        $forms = Form::where('owner_id', $request->user()->id)->when($search, function ($q) use ($search) {
            $q->where('title', 'like', "%$search%");
        })->paginate(30);

        return Inertia::render('forms/list', [
            'forms' => $forms,
        ]);
    }

    /** ------------------------------
     *  UPDATE FORM (CLEAN VERSION)
     * ------------------------------*/
    public function update(Request $request, Form $form)
    {

        $this->ensureUserIsOwner($form);
        $validator = Validator::make($request->all(), [
            'title' => 'required|string',
            'description' => 'nullable|string',
            'questions' => 'required|array|min:1',
            'questions.*.id' => 'nullable|string|exists:questions,id',
            'questions.*.text' => 'required|string',
            'questions.*.description' => 'nullable|string',
            'questions.*.required' => 'required|boolean',
            'questions.*.point' => 'required|numeric|min:0.1',
            'questions.*.order' => 'required|integer|min:1',

            'questions.*.choices' => 'required|array|min:2',
            'questions.*.choices.*.id' => 'nullable|string|exists:question_choices,id',
            'questions.*.choices.*.text' => 'required|string',
            'questions.*.choices.*.is_correct' => 'required|boolean',
        ]);

        $validator->after(function ($validator) use ($request) {
            foreach ($request->questions as $i => $q) {

                $correctCount = collect($q['choices'])
                    ->where('is_correct', true)
                    ->count();

                if ($correctCount !== 1) {
                    $validator->errors()->add(
                        "questions.$i.choices",
                        "จำเป็นต้องเลือกตัวเลือกข้อที่ถูกต้อง"
                    );
                }
            }
        });

        $validated = $validator->validate();

        $form->update([
            'title' => $validated['title'],
            'description' => $validated['description'],
        ]);

        $incomingQuestionIds = [];

        foreach ($validated['questions'] as $qData) {

            $question = $form->questions()->updateOrCreate(
                ['id' => $qData['id'] ?? null],
                [
                    'question_text' => $qData['text'],
                    'description'   => $qData['description'],
                    'point'         => $qData['point'],
                    'order'         => $qData['order'],
                    'is_required'   => $qData['required'],
                ]
            );

            $incomingQuestionIds[] = $question->id;

            $choiceIds = [];

            foreach ($qData['choices'] as $cData) {
                $choice = $question->choices()->updateOrCreate(
                    ['id' => $cData['id'] ?? null],
                    [
                        'choice_text' => $cData['text'],
                        'is_correct'  => $cData['is_correct'],
                    ]
                );

                $choiceIds[] = $choice->id;
            }

            // remove deleted choices
            $question->choices()->whereNotIn('id', $choiceIds)->delete();
        }

        // remove deleted questions
        $form->questions()->whereNotIn('id', $incomingQuestionIds)->delete();

        return back()->with('success', 'อัพเดตสำเร็จ');
    }

    /** ------------------------------
     *  EDIT FORM
     * ------------------------------*/
    public function edit(Form $form, Request $request)
    {
        $this->ensureUserIsOwner($form);
        $search = $request->search;

        $exams = $form->exams()
            ->select('id', 'form_id', 'teacher_id', 'title', 'start_date', 'end_date')
            ->withCount('participants')
            ->when($search, function ($q) use ($search) {
                $q->where('title', 'like', "%$search%");
            })
            ->orderBy('start_date', 'desc')
            ->paginate(5)
            ->withQueryString();

        return Inertia::render('forms/edit', [
            'formData' => $this->loadForm($form),
            'exams'    => $exams,
        ]);
    }



    public function destroy(Form $form){
        $this->ensureUserIsOwner($form);
        $form->delete();
        return redirect()->route('forms.index')->with('success', 'ลบสำเร็จ');
    }
}
