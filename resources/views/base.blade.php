<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" style="font-size: .875em">
	<head>
		<meta charset="utf-8">
		<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

		<link rel="icon" href="/favicon.ico" sizes="32x32">
		<link rel="icon" href="/favicon.svg" type="image/svg+xml">
		<link rel="apple-touch-icon" href="/apple-touch-icon.png">

		@yield('head')

		@fonts

		@if (config('services.fathom.id'))
			<script
				src="https://cdn.usefathom.com/script.js"
				data-site="{{ config('services.fathom.id') }}"
				data-spa="history"
				defer
			></script>
		@endif
	</head>
	<body class="font-sans bg-gray-100">
		@yield('body')
	</body>
</html>
